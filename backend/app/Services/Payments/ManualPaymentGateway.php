<?php

namespace App\Services\Payments;

use App\Enums\PaymentKind;
use App\Enums\PaymentMethod;
use App\Exceptions\InvalidPaymentWebhook;
use App\Models\Order;
use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use LogicException;

final class ManualPaymentGateway implements PaymentGateway
{
    public function provider(): string
    {
        return 'manual';
    }

    public function createPayment(Order $order, PaymentKind $kind, PaymentMethod $method): PaymentIntent
    {
        $amount = match ($kind) {
            PaymentKind::Deposit => $order->deposit_amount,
            PaymentKind::Balance => $order->balance_amount,
            PaymentKind::Refund => throw new LogicException('Refunds cannot create a checkout payment intent.'),
        };
        $reference = 'GFT-PAY-'.$order->id.'-'.Str::upper(Str::random(6));
        $baseUrl = rtrim((string) config('app.frontend_url', ''), '/');

        return new PaymentIntent(
            reference: $reference,
            redirectUrl: $baseUrl.'/orders/'.$order->id.'?payment=manual',
            amount: $amount,
        );
    }

    public function parseWebhook(Request $request): PaymentEvent
    {
        throw new InvalidPaymentWebhook('Manual payments are verified by studio staff, not via webhooks.');
    }

    public function refund(Payment $payment, int $amount): RefundResult
    {
        if ($amount < 1 || $amount > $payment->amount) {
            return new RefundResult(false, null, 'Refund amount is outside the payment amount.');
        }

        return new RefundResult(true, 'manual-refund-'.Str::uuid());
    }
}
