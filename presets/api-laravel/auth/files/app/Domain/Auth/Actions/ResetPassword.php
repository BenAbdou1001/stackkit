<?php

declare(strict_types=1);

namespace App\Domain\Auth\Actions;

use App\Domain\Auth\Data\Session;
use App\Domain\Users\Models\User;
use Illuminate\Support\Facades\DB;

/** A reset link proves the inbox, so it also verifies the email. Ends every session and signs in. */
final class ResetPassword
{
    public function __construct(
        private readonly ConsumeEmailToken $consume,
        private readonly RevokeSessions $revoke,
        private readonly StartSession $startSession,
    ) {}

    public function handle(string $token, string $password, string $client, ?string $userAgent): Session
    {
        $user = DB::transaction(function () use ($token, $password): User {
            $user = $this->consume->handle($token, 'password_reset');
            $user->update(['password' => $password, 'email_verified_at' => $user->email_verified_at ?? now()]);
            $this->revoke->handle($user);

            return $user;
        });

        return $this->startSession->handle($user, $client, $userAgent);
    }
}
