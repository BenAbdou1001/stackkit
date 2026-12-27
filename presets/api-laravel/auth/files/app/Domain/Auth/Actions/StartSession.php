<?php

declare(strict_types=1);

namespace App\Domain\Auth\Actions;

use App\Domain\Auth\Data\Session;
use App\Domain\Auth\Models\RefreshToken;
use App\Domain\Users\Models\User;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Str;

final class StartSession
{
    public function handle(User $user, string $client, ?string $userAgent, ?string $familyId = null): Session
    {
        $refresh = Str::random(64);
        RefreshToken::query()->create([
            'user_id' => $user->id,
            'family_id' => $familyId ?? (string) Str::uuid(),
            'token_hash' => hash('sha256', $refresh),
            'client' => $client,
            'user_agent' => $userAgent,
            'expires_at' => now()->addSeconds(Config::integer('auth.refresh_ttl')),
        ]);
        $access = $user->createToken($client, ['*'], now()->addSeconds(Config::integer('auth.access_ttl')));

        return new Session($user, $access->plainTextToken, $refresh);
    }
}
