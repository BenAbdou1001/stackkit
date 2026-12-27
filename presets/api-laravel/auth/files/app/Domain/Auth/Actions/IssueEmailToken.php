<?php

declare(strict_types=1);

namespace App\Domain\Auth\Actions;

use App\Domain\Auth\Models\EmailToken;
use App\Domain\Users\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** A fresh single-use token; the ones still open for the same purpose stop working. */
final class IssueEmailToken
{
    public function handle(User $user, string $purpose, int $ttlSeconds): string
    {
        $token = Str::random(64);
        DB::transaction(function () use ($user, $purpose, $ttlSeconds, $token): void {
            EmailToken::query()->where('user_id', $user->id)->where('purpose', $purpose)
                ->whereNull('used_at')->update(['used_at' => now()]);
            EmailToken::query()->create([
                'user_id' => $user->id,
                'purpose' => $purpose,
                'token_hash' => hash('sha256', $token),
                'expires_at' => now()->addSeconds($ttlSeconds),
            ]);
        });

        return $token;
    }
}
