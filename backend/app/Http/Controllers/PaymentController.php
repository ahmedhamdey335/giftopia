<?php

namespace App\Http\Controllers;

use App\Enums\OrderStatus;
use App\Enums\PaymentKind;
use App\Enums\PaymentMethod;
use App\Enums\PaymentRecordStatus;
use App\Exceptions\CheckoutException;
use App\Exceptions\InvalidPaymentWebhook;
use App\Exceptions\InvalidWebhookSignature;
use App\Http\Requests\PaymentAttemptRequest;
use App\Models\Order;
use App\Models\Payment;
use App\Services\Assets\AssetUploadService;
use App\Services\Payments\PaymentService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\URL;

class PaymentController extends Controller
{
    public function store(PaymentAttemptRequest $request, Order $order, PaymentService $payments): JsonResponse
    {
        $this->authorize('view', $order);

        try {
            $payment = $payments->createAttempt(
                $order,
                PaymentKind::from($request->validated('kind')),
                PaymentMethod::from($request->validated('method')),
            );
        } catch (CheckoutException $exception) {
            return ApiResponse::error($exception->getMessage(), $exception->errors, $exception->status);
        }

        return ApiResponse::success([
            'id' => $payment->id,
            'provider' => $payment->provider,
            'reference' => $payment->provider_reference,
            'redirect_url' => $payment->redirect_url,
            'amount' => $payment->amount,
            'kind' => $payment->kind->value,
            'method' => $payment->method->value,
            'status' => $payment->status->value,
        ], 'Payment attempt created.');
    }

    public function submitTransferProof(
        Request $request,
        Order $order,
        Payment $payment,
        PaymentService $payments,
        AssetUploadService $uploads,
    ): JsonResponse {
        $this->authorize('view', $order);

        $validated = $request->validate([
            'transfer_reference' => ['required', 'string', 'min:3', 'max:120'],
            'sender_phone' => ['nullable', 'string', 'max:32'],
            'receipt' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);

        $receipt = $request->hasFile('receipt')
            ? $uploads->uploadPaymentReceipt($request->file('receipt'), $request->user())
            : null;

        try {
            $updated = $payments->submitTransferProof(
                $order,
                $payment,
                $request->user(),
                $validated['transfer_reference'],
                $validated['sender_phone'] ?? null,
                $receipt,
            );
        } catch (CheckoutException $exception) {
            return ApiResponse::error($exception->getMessage(), $exception->errors, $exception->status);
        }

        $meta = is_array($updated->meta) ? $updated->meta : [];
        $receiptId = $meta['receipt_asset_id'] ?? null;

        return ApiResponse::success([
            'id' => $updated->id,
            'status' => $updated->status->value,
            'transfer_reference' => $meta['transfer_reference'] ?? null,
            'sender_phone' => $meta['sender_phone'] ?? null,
            'transfer_submitted_at' => $meta['transfer_submitted_at'] ?? null,
            'receipt_url' => is_string($receiptId)
                ? URL::temporarySignedRoute('assets.file', now()->addMinutes(15), ['asset' => $receiptId])
                : null,
        ], 'Transfer proof submitted.');
    }

    public function webhook(Request $request, string $provider, PaymentService $payments): JsonResponse
    {
        try {
            $payments->handleWebhook($provider, $request);
        } catch (InvalidWebhookSignature $exception) {
            return ApiResponse::error('Invalid webhook signature.', status: 401);
        } catch (InvalidPaymentWebhook $exception) {
            return ApiResponse::error($exception->getMessage(), status: 422);
        } catch (CheckoutException $exception) {
            return ApiResponse::error($exception->getMessage(), $exception->errors, $exception->status);
        }

        return ApiResponse::success(['received' => true], 'Webhook received.');
    }

    public function cancel(Request $request, Order $order): JsonResponse
    {
        $this->authorize('view', $order);

        try {
            DB::transaction(function () use ($order): void {
                $lockedOrder = Order::query()->lockForUpdate()->findOrFail($order->id);
                if ($lockedOrder->status !== OrderStatus::AwaitingDeposit) {
                    throw new CheckoutException('Only orders awaiting a deposit can be cancelled.', 422);
                }

                $lockedOrder->status = OrderStatus::Cancelled;
                $lockedOrder->cancelled_at = now();
                $lockedOrder->save();
                $lockedOrder->payments()
                    ->where('kind', PaymentKind::Deposit->value)
                    ->where('status', PaymentRecordStatus::Pending->value)
                    ->update(['status' => PaymentRecordStatus::Cancelled->value]);
            });
        } catch (CheckoutException $exception) {
            return ApiResponse::error($exception->getMessage(), $exception->errors, $exception->status);
        }

        return ApiResponse::success(['status' => OrderStatus::Cancelled->value], 'Order cancelled.');
    }
}
