<?php

namespace App\Http\Controllers\Admin;

use App\Enums\PaymentKind;
use App\Exceptions\CheckoutException;
use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Services\Payments\PaymentService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\URL;

class PaymentVerificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['sometimes', 'string', 'in:pending,succeeded,failed,cancelled,all'],
            'kind' => ['sometimes', 'string', 'in:deposit,balance'],
            'provider' => ['sometimes', 'string', 'in:manual,fake,paymob,all'],
        ]);

        $query = Payment::query()
            ->with(['order.user'])
            ->whereIn('kind', [PaymentKind::Deposit->value, PaymentKind::Balance->value])
            ->latest('id');

        $status = $validated['status'] ?? 'pending';
        if ($status !== 'all') {
            $query->where('status', $status);
        }

        if (isset($validated['kind'])) {
            $query->where('kind', $validated['kind']);
        }

        $provider = $validated['provider'] ?? 'manual';
        if ($provider !== 'all') {
            $query->where('provider', $provider);
        }

        $page = $query->paginate(25);

        return ApiResponse::success([
            'items' => $page->getCollection()->map(fn (Payment $payment): array => $this->present($payment))->all(),
            'pagination' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(),
                'total' => $page->total(),
            ],
        ]);
    }

    public function confirm(Request $request, Payment $payment, PaymentService $payments): JsonResponse
    {
        $validated = $request->validate([
            'note' => ['nullable', 'string', 'max:500'],
        ]);

        try {
            $confirmed = $payments->confirmManualPayment($payment, $request->user(), $validated['note'] ?? null);
        } catch (CheckoutException $exception) {
            return ApiResponse::error($exception->getMessage(), $exception->errors, $exception->status);
        }

        return ApiResponse::success($this->present($confirmed), 'Payment confirmed.');
    }

    public function reject(Request $request, Payment $payment, PaymentService $payments): JsonResponse
    {
        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:3', 'max:500'],
        ]);

        try {
            $rejected = $payments->rejectManualPayment($payment, $request->user(), $validated['reason']);
        } catch (CheckoutException $exception) {
            return ApiResponse::error($exception->getMessage(), $exception->errors, $exception->status);
        }

        return ApiResponse::success($this->present($rejected), 'Payment rejected.');
    }

    /**
     * @return array<string, mixed>
     */
    private function present(Payment $payment): array
    {
        $meta = is_array($payment->meta) ? $payment->meta : [];
        $receiptId = $meta['receipt_asset_id'] ?? null;

        return [
            'id' => $payment->id,
            'order_id' => $payment->order_id,
            'order_number' => $payment->order?->order_number,
            'order_status' => $payment->order?->status?->value,
            'customer_name' => $payment->order?->shipping_name ?? $payment->order?->user?->name,
            'customer_phone' => $payment->order?->shipping_phone,
            'customer_email' => $payment->order?->user?->email,
            'kind' => $payment->kind->value,
            'method' => $payment->method->value,
            'provider' => $payment->provider,
            'reference' => $payment->provider_reference,
            'amount' => $payment->amount,
            'currency' => $payment->currency,
            'status' => $payment->status->value,
            'failure_reason' => $payment->failure_reason,
            'transfer_reference' => $meta['transfer_reference'] ?? null,
            'sender_phone' => $meta['sender_phone'] ?? null,
            'transfer_submitted_at' => $meta['transfer_submitted_at'] ?? null,
            'verification_note' => $meta['verification_note'] ?? null,
            'receipt_url' => is_string($receiptId)
                ? URL::temporarySignedRoute('assets.file', now()->addMinutes(15), ['asset' => $receiptId])
                : null,
            'paid_at' => $payment->paid_at?->toIso8601String(),
            'created_at' => $payment->created_at->toIso8601String(),
        ];
    }
}
