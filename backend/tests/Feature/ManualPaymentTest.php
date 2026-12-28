<?php

namespace Tests\Feature;

use App\Enums\ColorSwatchRole;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentRecordStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductionStatus;
use App\Mail\OrderConfirmationMail;
use App\Mail\OrderNoticeMail;
use App\Models\BaseItem;
use App\Models\ColorSwatch;
use App\Models\Font;
use App\Models\Mold;
use App\Models\Mood;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Technique;
use App\Models\TextColor;
use App\Models\User;
use App\Services\Studio\StudioConfiguration;
use App\Services\Studio\StudioQuoteService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ManualPaymentTest extends TestCase
{
    use RefreshDatabase;

    public function test_health_endpoint_reports_ok(): void
    {
        $this->getJson('/api/health')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.status', 'ok');
    }

    public function test_manual_instapay_deposit_transfer_proof_and_staff_confirmation(): void
    {
        Mail::fake();
        Storage::fake('private_assets');
        config(['services.payments.gateway' => 'manual']);
        config(['studio.manual_payments.instapay_handle' => 'giftopia@instapay']);

        $customer = User::factory()->create();
        $staff = User::factory()->create(['role' => 'producer']);
        $quote = $this->createQuotedDesign($customer);

        $catalog = $this->getJson('/api/studio/catalog')->assertOk();
        $catalog->assertJsonPath('data.checkout.payment_gateway', 'manual')
            ->assertJsonPath('data.checkout.payment_methods', ['instapay', 'vodafone_cash'])
            ->assertJsonPath('data.checkout.manual_payments.instapay_handle', 'giftopia@instapay');

        $checkout = $this->actingAs($customer, 'sanctum')
            ->withHeader('Idempotency-Key', 'manual-instapay-1')
            ->postJson('/api/checkout', $this->checkoutPayload($quote->id, PaymentMethod::InstaPay->value))
            ->assertCreated();

        $orderId = $checkout->json('data.id');
        $order = Order::query()->findOrFail($orderId);
        $payment = $order->payments()->firstOrFail();

        $this->assertSame('manual', $payment->provider);
        $this->assertSame(PaymentMethod::InstaPay, $payment->method);
        $this->assertStringContainsString('/orders/'.$order->id.'?payment=manual', (string) $payment->redirect_url);

        $proofResponse = $this->actingAs($customer, 'sanctum')
            ->post('/api/orders/'.$order->id.'/payments/'.$payment->id.'/transfer-proof', [
                'transfer_reference' => 'IPN-99887766',
                'sender_phone' => '01012345678',
                'receipt' => UploadedFile::fake()->image('receipt.png', 300, 400),
            ])
            ->assertOk()
            ->assertJsonPath('data.transfer_reference', 'IPN-99887766');

        $this->assertNotNull($proofResponse->json('data.receipt_url'));

        // Customer order resource exposes active manual payment details.
        $this->actingAs($customer, 'sanctum')
            ->getJson('/api/orders/'.$order->id)
            ->assertOk()
            ->assertJsonPath('data.active_payment.id', $payment->id)
            ->assertJsonPath('data.active_payment.provider', 'manual')
            ->assertJsonPath('data.active_payment.transfer_reference', 'IPN-99887766');

        // Customer cannot access staff payment verification endpoints.
        $this->actingAs($customer, 'sanctum')
            ->getJson('/api/admin/payments')
            ->assertForbidden();

        // Staff lists pending manual payments and confirms the deposit.
        $this->actingAs($staff, 'sanctum')
            ->getJson('/api/admin/payments?status=pending')
            ->assertOk()
            ->assertJsonPath('data.items.0.id', $payment->id)
            ->assertJsonPath('data.items.0.transfer_reference', 'IPN-99887766');

        $this->actingAs($staff, 'sanctum')
            ->postJson('/api/admin/payments/'.$payment->id.'/confirm', ['note' => 'Verified in InstaPay app'])
            ->assertOk()
            ->assertJsonPath('data.status', 'succeeded');

        $order->refresh();
        $this->assertSame(OrderStatus::Confirmed, $order->status);
        $this->assertSame(PaymentStatus::DepositPaid, $order->payment_status);
        $this->assertSame($order->deposit_amount, $order->amount_paid);
        $this->assertSame(ProductionStatus::AwaitingProof, $order->items()->firstOrFail()->production_status);

        Mail::assertQueued(OrderConfirmationMail::class);
    }

    public function test_manual_payment_rejection_allows_customer_retry_and_balance_confirmation(): void
    {
        Mail::fake();
        config(['services.payments.gateway' => 'manual']);

        $customer = User::factory()->create();
        $admin = User::factory()->create(['role' => 'admin']);
        $quote = $this->createQuotedDesign($customer, personalized: false);

        $checkout = $this->actingAs($customer, 'sanctum')
            ->withHeader('Idempotency-Key', 'manual-vfc-1')
            ->postJson('/api/checkout', $this->checkoutPayload($quote->id, PaymentMethod::VodafoneCash->value, personalized: false))
            ->assertCreated();

        $order = Order::query()->findOrFail($checkout->json('data.id'));
        $depositPayment = $order->payments()->firstOrFail();

        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/admin/payments/'.$depositPayment->id.'/reject', [
                'reason' => 'Reference not found in Vodafone Cash history.',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'failed');

        $this->assertSame(PaymentRecordStatus::Failed, $depositPayment->fresh()->status);
        $this->assertSame(OrderStatus::AwaitingDeposit, $order->fresh()->status);

        // Customer creates a new attempt after rejection.
        $retry = $this->actingAs($customer, 'sanctum')
            ->postJson('/api/orders/'.$order->id.'/payments', [
                'kind' => 'deposit',
                'method' => PaymentMethod::InstaPay->value,
            ])
            ->assertOk();

        $retryPayment = Payment::query()->findOrFail($retry->json('data.id'));
        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/admin/payments/'.$retryPayment->id.'/confirm')
            ->assertOk();

        // Advance order to awaiting_balance and verify balance confirmation.
        $order->refresh();
        $order->status = OrderStatus::AwaitingBalance;
        $order->save();
        $order->items()->update(['production_status' => ProductionStatus::Packed->value]);

        $balanceResp = $this->actingAs($customer, 'sanctum')
            ->postJson('/api/orders/'.$order->id.'/payments', [
                'kind' => 'balance',
                'method' => PaymentMethod::VodafoneCash->value,
            ])
            ->assertOk();

        $balancePayment = Payment::query()->findOrFail($balanceResp->json('data.id'));
        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/admin/payments/'.$balancePayment->id.'/confirm')
            ->assertOk();

        $order->refresh();
        $this->assertSame(PaymentStatus::Paid, $order->payment_status);
        $this->assertSame(OrderStatus::ReadyForDelivery, $order->status);
        Mail::assertQueued(OrderNoticeMail::class);
    }

    private function createQuotedDesign(User $user, bool $personalized = true)
    {
        $base = BaseItem::factory()->create(['base_price' => 20000, 'max_text_chars' => 24]);
        $mold = Mold::factory()->create(['base_item_id' => $base->id, 'depth_mm' => 10, 'price_delta' => 0]);
        $mood = Mood::factory()->create();
        $technique = Technique::factory()->create(['requires_accent' => false, 'price_delta' => 0]);
        $baseColor = ColorSwatch::factory()->create(['role' => ColorSwatchRole::Base, 'price_delta' => 0]);
        $font = Font::factory()->create(['price_delta' => 0]);
        $textColor = TextColor::factory()->create(['price_delta' => 0]);

        $config = StudioConfiguration::fromArray([
            'base_item_id' => $base->id,
            'mold_id' => $mold->id,
            'mood_id' => $mood->id,
            'technique_id' => $technique->id,
            'base_color_id' => $baseColor->id,
            'personalization_text' => $personalized ? 'Sara' : null,
            'font_id' => $personalized ? $font->id : null,
            'text_color_id' => $personalized ? $textColor->id : null,
        ]);

        return app(StudioQuoteService::class)->create($config, $user);
    }

    /**
     * @return array<string, mixed>
     */
    private function checkoutPayload(string $quoteId, string $method, bool $personalized = true): array
    {
        return [
            'quote_id' => $quoteId,
            'shipping' => [
                'recipient_name' => 'Amina',
                'phone' => '+201001234567',
                'address_line1' => '10 El-Bahr Street',
                'city' => 'Tanta',
                'governorate' => 'Gharbia',
                'country' => 'Egypt',
            ],
            'payment_method' => $method,
            'acknowledgments' => [
                'handmade_variation' => true,
                'refund_policy' => true,
                ...($personalized ? ['proof_auto_approval' => true] : []),
            ],
        ];
    }
}
