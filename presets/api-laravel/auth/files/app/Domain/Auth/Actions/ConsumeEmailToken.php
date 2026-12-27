<?php

declare(strict_types=1);

namespace App\Domain\Auth\Actions;

use App\Domain\Auth\Exceptions\AuthException;
use App\Domain\Auth\Models\EmailToken;
use App\Domain\Users\Models\User;

/** Uses a token once: one conditional update, so a lost race gets nothing. */
final class ConsumeEmailToken
{
    public function handle(string $token, string $purpose): User
    {
        $hash = hash('sha256', $token);
        $used = EmailToken::query()->where('token_hash', $hash)->where('purpose', $purpose)
            ->whereNull('used_at')->where('expires_at', '>', now())->update(['used_at' => now()]);
        if ($used !== 1) {
            throw AuthException::tokenInvalid();
        }
        $found = EmailToken::query()->where('token_hash', $hash)->firstOrFail();

        return User::query()->findOrFail($found->user_id);
    }
}
