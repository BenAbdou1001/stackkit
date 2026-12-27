<?php

declare(strict_types=1);

namespace App\Domain\Auth\Actions;

use Illuminate\Support\Facades\DB;

final class VerifyEmail
{
    public function __construct(private readonly ConsumeEmailToken $consume) {}

    public function handle(string $token): void
    {
        DB::transaction(function () use ($token): void {
            $user = $this->consume->handle($token, 'email_verification');
            if ($user->email_verified_at === null) {
                $user->update(['email_verified_at' => now()]);
            }
        });
    }
}
