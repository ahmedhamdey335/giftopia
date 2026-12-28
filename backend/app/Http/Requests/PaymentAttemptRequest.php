<?php

namespace App\Http\Requests;

use App\Enums\PaymentMethod;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class PaymentAttemptRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'kind' => ['required', Rule::in(['deposit', 'balance'])],
            'method' => [
                'required',
                Rule::in(PaymentMethod::allowedForGateway((string) config('services.payments.gateway', 'fake'))),
            ],
        ];
    }
}
