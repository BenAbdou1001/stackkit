<?php

declare(strict_types=1);

namespace App\Domain\Auth\Actions;

use App\Domain\Auth\Models\RefreshToken;

/** Idempotent: an unknown or missing token is a sign-out already. */
final class EndSession
{
    public function handle(?string $presented): void
    {
        $known = RefreshToken::query()->where('token_hash', hash('sha256', (string) $presented))->first();
        if ($known === null) {
            return;
        }
        RefreshToken::query()->where('family_id', $known->family_id)->whereNull('revoked_at')
            ->update(['revoked_at' => now()]);
    }
}
