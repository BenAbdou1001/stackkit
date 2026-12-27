<?php

declare(strict_types=1);

namespace App\Domain\Auth\Actions;

use App\Domain\Auth\Data\Session;
use App\Domain\Auth\Exceptions\AuthException;
use App\Domain\Auth\Models\RefreshToken;
use App\Domain\Users\Models\User;
use Illuminate\Support\Facades\DB;

/** Rotates inside the family; a revoked token (reuse or a lost race) revokes the whole family. */
final class RefreshSession
{
    public function __construct(private readonly StartSession $startSession) {}

    public function handle(?string $presented, string $client, ?string $userAgent): Session
    {
        if ($presented === null || $presented === '') {
            throw AuthException::refreshInvalid();
        }
        $hash = hash('sha256', $presented);
        $session = DB::transaction(function () use ($hash, $client, $userAgent): ?Session {
            $revoked = RefreshToken::query()->where('token_hash', $hash)->whereNull('revoked_at')
                ->where('expires_at', '>', now())->update(['revoked_at' => now()]);
            if ($revoked !== 1) {
                return null;
            }
            $previous = RefreshToken::query()->where('token_hash', $hash)->firstOrFail();

            return $this->startSession->handle(
                User::query()->findOrFail($previous->user_id), $client, $userAgent, $previous->family_id,
            );
        });
        if ($session !== null) {
            return $session;
        }
        $known = RefreshToken::query()->where('token_hash', $hash)->first();
        if ($known?->revoked_at !== null) {
            RefreshToken::query()->where('family_id', $known->family_id)->whereNull('revoked_at')
                ->update(['revoked_at' => now()]);
            throw AuthException::refreshReused();
        }
        throw AuthException::refreshInvalid();
    }
}
