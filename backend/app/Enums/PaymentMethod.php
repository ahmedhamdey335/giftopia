<?php

namespace App\Enums;

enum PaymentMethod: string
{
    case Card = 'card';
    case Wallet = 'wallet';
    case InstaPay = 'instapay';
    case VodafoneCash = 'vodafone_cash';

    /**
     * @return list<string>
     */
    public static function allowedForGateway(string $gateway): array
    {
        return match ($gateway) {
            'manual' => [self::InstaPay->value, self::VodafoneCash->value],
            default => [self::Card->value, self::Wallet->value],
        };
    }
}
