<?php

declare(strict_types=1);

namespace App\Domain\Auth\Actions;

use App\Domain\Auth\Exceptions\AuthException;
use Illuminate\Support\Facades\RateLimiter;

use function Illuminate\Support\defer;

/** Counts every address the same, known or not, and sends after the answer: timing tells nothing. */
final class RequestPasswordReset
{
    public function handle(string $email): void
    {
        $key = 'forgot|'.$email;
        if (RateLimiter::tooManyAttempts($key, 5)) {
            throw AuthException::tooManyAttempts(RateLimiter::availableIn($key));
        }
        RateLimiter::hit($key, 60 * 60);
        defer(fn () => app(SendPasswordReset::class)->handle($email));
    }
}
