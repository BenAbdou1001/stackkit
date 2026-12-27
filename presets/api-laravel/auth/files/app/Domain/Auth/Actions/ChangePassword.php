<?php

declare(strict_types=1);

namespace App\Domain\Auth\Actions;

use App\Domain\Auth\Data\Session;
use App\Domain\Auth\Exceptions\AuthException;
use App\Domain\Auth\Models\EmailToken;
use App\Domain\Users\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;

/** Asks for the current password again, so a stolen session is not enough to take the account. */
final class ChangePassword
{
    public function __construct(
        private readonly RevokeSessions $revoke,
        private readonly StartSession $startSession,
    ) {}

    public function handle(User $user, string $current, string $next, string $client, ?string $userAgent): Session
    {
        $key = 'password|'.$user->id;
        if (RateLimiter::tooManyAttempts($key, 10)) {
            throw AuthException::tooManyAttempts(RateLimiter::availableIn($key));
        }
        RateLimiter::hit($key, 15 * 60);
        if ($user->password === null) {
            throw AuthException::useGoogle();
        }
        if (! Hash::check($current, $user->password)) {
            throw AuthException::passwordIncorrect();
        }
        RateLimiter::clear($key);
        DB::transaction(function () use ($user, $next): void {
            $user->update(['password' => $next]);
            EmailToken::query()->where('user_id', $user->id)->where('purpose', 'password_reset')
                ->whereNull('used_at')->update(['used_at' => now()]);
            $this->revoke->handle($user);
        });

        return $this->startSession->handle($user, $client, $userAgent);
    }
}
