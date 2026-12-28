<?php

namespace App\Services\Payments;

use App\Enums\OrderStatus;
use App\Enums\PaymentKind;
use App\Enums\PaymentMethod;
use App\Enums\PaymentRecordStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductionEventType;
use App\Exceptions\CheckoutException;
use App\Mail\OrderConfirmationMail;
use App\Mail\OrderNoticeMail;
use App\Models\Asset;
use App\Models\Order;
use App\Models\Payment;
use App\Models\User;
use App\Services\Production\ProofService;
use App\Services\Production\TransitionService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;

final class PaymentService
{
    public function __construct(
        private readonly PaymentGateway $gateway,
        private readonly TransitionService $transitions,
        private readonly ProofService $proofs,
    ) {}

    public function createAttempt(Order $order, PaymentKind $kind, PaymentMethod $method): Payment
    {
        return DB::transaction(function () use ($order, $kind, $method): Payment {
            $lockedOrder = Order::query()->lockForUpdate()->findOrFail($order->id);
            $expectedAmount = match ($kind) {
                PaymentKind::Deposit => $lockedOrder->deposit_amount,
                PaymentKind::Balance => $lockedOrder->balance_amount,
                PaymentKind::Refund => throw new CheckoutException('Refund payments cannot be initiated by customers.'),
            };
            $expectedStatus = $kind === PaymentKind::Deposit
                ? OrderStatus::AwaitingDeposit
                : OrderStatus::AwaitingBalance;
            if ($lockedOrder->status !== $expectedStatus) {
                throw new CheckoutException('This payment is not currently due.', 422, [
                    'kind' => ['The order is not in the required payment state.'],
                ]);
            }
            if ($expectedAmount < 1) {
                throw new CheckoutException('No amount is due for this payment kind.', 422);
            }

            $openAttempt = $lockedOrder->payments()
                ->where('kind', $kind->value)
                ->where('status', PaymentRecordStatus::Pending->value)
                ->latest('id')
                ->first();
            if ($openAttempt !== null && $openAttempt->method === $method) {
                return $openAttempt;
            }
            $openAttempt?->update(['status' => PaymentRecordStatus::Cancelled]);

            $intent = $this->gateway->createPayment($lockedOrder, $kind, $method);
            if ($intent->reference === '' || $intent->amount !== $expectedAmount) {
                throw new \LogicException('The payment gateway returned an invalid payment intent.');
            }

            return $lockedOrder->payments()->create([
                'kind' => $kind,
                'method' => $method,
                'provider' => $this->gateway->provider(),
                'provider_reference' => $intent->reference,
                'amount' => $intent->amount,
                'currency' => $lockedOrder->currency,
                'status' => PaymentRecordStatus::Pending,
                'redirect_url' => $intent->redirectUrl,
            ]);
        });
    }

    public function pendingAttempt(Order $order, PaymentKind $kind): ?Payment
    {
        return $order->payments()
            ->where('kind', $kind->value)
            ->where('status', PaymentRecordStatus::Pending->value)
            ->latest('id')
            ->first();
    }

    public function handleWebhook(string $provider, Request $request): bool
    {
        if ($provider !== $this->gateway->provider()) {
            throw new CheckoutException('Unknown payment provider.', 404);
        }

        $event = $this->gateway->parseWebhook($request);
        $mailOrder = DB::transaction(function () use ($provider, $event): ?array {
            $payment = Payment::query()
                ->where('provider', $provider)
                ->where('provider_reference', $event->reference)
                ->where('kind', '!=', PaymentKind::Refund->value)
                ->lockForUpdate()
                ->first();
            if ($payment === null || $payment->status !== PaymentRecordStatus::Pending) {
                return null;
            }
            if ($event->amount !== $payment->amount) {
                throw new CheckoutException('Payment amount does not match the payment intent.', 422);
            }

            return $this->settlePayment($payment, $event->status, ['webhook' => $event->raw]);
        });

        $this->dispatchSettlementEmails($mailOrder);

        return true;
    }

    public function submitTransferProof(
        Order $order,
        Payment $payment,
        User $customer,
        string $transferReference,
        ?string $senderPhone = null,
        ?Asset $receipt = null,
    ): Payment {
        return DB::transaction(function () use ($order, $payment, $customer, $transferReference, $senderPhone, $receipt): Payment {
            $locked = Payment::query()->lockForUpdate()->findOrFail($payment->id);
            if ($locked->order_id !== $order->id) {
                throw new CheckoutException('Payment does not belong to this order.', 404);
            }
            if ($locked->provider !== 'manual') {
                throw new CheckoutException('Transfer proof is only supported for manual payments.', 422);
            }
            if ($locked->status !== PaymentRecordStatus::Pending) {
                throw new CheckoutException('This payment attempt is no longer pending.', 422);
            }

            $meta = is_array($locked->meta) ? $locked->meta : [];
            $meta['transfer_reference'] = trim($transferReference);
            if ($senderPhone !== null && trim($senderPhone) !== '') {
                $meta['sender_phone'] = trim($senderPhone);
            }
            if ($receipt !== null) {
                $meta['receipt_asset_id'] = $receipt->id;
            }
            $meta['submitted_by'] = $customer->id;
            $meta['transfer_submitted_at'] = now()->toIso8601String();

            $locked->meta = $meta;
            $locked->save();

            return $locked->fresh();
        });
    }

    public function confirmManualPayment(Payment $payment, User $staff, ?string $note = null): Payment
    {
        $result = DB::transaction(function () use ($payment, $staff, $note): array {
            $locked = Payment::query()->lockForUpdate()->findOrFail($payment->id);
            if ($locked->provider !== 'manual') {
                throw new CheckoutException('Only manual payment attempts can be manually confirmed.', 422);
            }
            if ($locked->status !== PaymentRecordStatus::Pending) {
                throw new CheckoutException('This payment attempt is no longer pending.', 409);
            }

            $existingMeta = is_array($locked->meta) ? $locked->meta : [];
            $meta = array_merge($existingMeta, [
                'verified_by' => $staff->id,
                'verified_at' => now()->toIso8601String(),
                'verification_note' => $note !== null && trim($note) !== '' ? trim($note) : null,
            ]);

            $mailOrder = $this->settlePayment($locked, PaymentRecordStatus::Succeeded, $meta, actor: $staff);

            return [
                'payment' => $locked->fresh(['order.user']),
                'mailOrder' => $mailOrder,
            ];
        });

        $this->dispatchSettlementEmails($result['mailOrder']);

        return $result['payment'];
    }

    public function rejectManualPayment(Payment $payment, User $staff, string $reason): Payment
    {
        return DB::transaction(function () use ($payment, $staff, $reason): Payment {
            $locked = Payment::query()->lockForUpdate()->findOrFail($payment->id);
            if ($locked->provider !== 'manual') {
                throw new CheckoutException('Only manual payment attempts can be manually rejected.', 422);
            }
            if ($locked->status !== PaymentRecordStatus::Pending) {
                throw new CheckoutException('This payment attempt is no longer pending.', 409);
            }

            $existingMeta = is_array($locked->meta) ? $locked->meta : [];
            $meta = array_merge($existingMeta, [
                'rejected_by' => $staff->id,
                'rejected_at' => now()->toIso8601String(),
                'rejection_reason' => trim($reason),
            ]);

            $this->settlePayment($locked, PaymentRecordStatus::Failed, $meta, failureReason: trim($reason), actor: $staff);

            return $locked->fresh(['order.user']);
        });
    }

    /**
     * @param  array<string, mixed>  $meta
     * @return array{deposit: ?int, balance: ?int}
     */
    private function settlePayment(
        Payment $payment,
        PaymentRecordStatus $status,
        array $meta,
        ?string $failureReason = null,
        ?User $actor = null,
    ): array {
        $order = Order::query()->lockForUpdate()->findOrFail($payment->order_id);
        $payment->status = $status;
        $payment->meta = $meta;
        if ($failureReason !== null) {
            $payment->failure_reason = $failureReason;
        }
        $sendDepositConfirmation = null;
        $sendBalanceConfirmation = false;
        $refreshDelivery = false;

        if ($status === PaymentRecordStatus::Succeeded) {
            $payment->paid_at = now();
            $order->amount_paid += $payment->amount;
            if ($payment->kind === PaymentKind::Deposit) {
                $order->deposit_paid_at = now();
                $order->payment_status = $order->balance_amount === 0
                    ? PaymentStatus::Paid
                    : PaymentStatus::DepositPaid;
                if ($order->balance_amount === 0) {
                    $order->balance_paid_at = now();
                }
                if ($order->status === OrderStatus::AwaitingDeposit) {
                    $order->status = OrderStatus::Confirmed;
                    $order->ready_by = now()->addDays((int) config('studio.delivery.lead_time_days', 7));
                    $this->transitions->recordOrderEvent($order, ProductionEventType::DepositReceived, actor: $actor);
                    $this->transitions->initializeAfterDeposit($order);
                    $this->proofs->createInitial($order);
                    $sendDepositConfirmation = $order->id;
                }
            } elseif ($payment->kind === PaymentKind::Balance) {
                $order->payment_status = PaymentStatus::Paid;
                $order->balance_paid_at = now();
                $this->transitions->recordOrderEvent(
                    $order,
                    ProductionEventType::BalanceReceived,
                    actor: $actor,
                    item: $order->items()->first(),
                );
                $sendBalanceConfirmation = true;
                $refreshDelivery = true;
            }
        } elseif ($status === PaymentRecordStatus::Failed) {
            $this->transitions->recordOrderEvent(
                $order,
                ProductionEventType::PaymentFailed,
                $failureReason ?? 'Payment attempt failed.',
                actor: $actor,
            );
        }

        $payment->save();
        $order->save();
        if ($refreshDelivery) {
            $this->transitions->refreshDeliveryReadiness($order);
        }

        return [
            'deposit' => $sendDepositConfirmation,
            'balance' => $sendBalanceConfirmation ? $order->id : null,
        ];
    }

    /**
     * @param  array{deposit: ?int, balance: ?int}|null  $mailOrder
     */
    private function dispatchSettlementEmails(?array $mailOrder): void
    {
        if ($mailOrder === null) {
            return;
        }

        DB::afterCommit(static function () use ($mailOrder): void {
            $depositOrderId = $mailOrder['deposit'];
            if ($depositOrderId !== null) {
                $order = Order::query()->with(['items', 'user'])->findOrFail($depositOrderId);
                Mail::to($order->user->email)
                    ->queue((new OrderConfirmationMail($order))->afterCommit());
            }
            $balanceOrderId = $mailOrder['balance'];
            if ($balanceOrderId !== null) {
                $order = Order::query()->with('user')->findOrFail($balanceOrderId);
                Mail::to($order->user->email)
                    ->queue((new OrderNoticeMail($order, 'balance_received'))->afterCommit());
            }
        });
    }
}
