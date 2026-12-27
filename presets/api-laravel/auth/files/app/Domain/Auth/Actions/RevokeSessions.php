<?php

declare(strict_types=1);

namespace App\Domain\Auth\Actions;

use App\Domain\Auth\Models\RefreshToken;
use App\Domain\Users\Models\User;

/** Ends every session of a user: refresh tokens are revoked and access tokens deleted. */
final class RevokeSessions
{
    public function handle(User $user): void
    {
        RefreshToken::query()->where('user_id', $user->id)->whereNull('revoked_at')->update(['revoked_at' => now()]);
        $user->tokens()->delete();
    }
}
