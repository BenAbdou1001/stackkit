<?php

declare(strict_types=1);

namespace App\Domain\Auth\Actions;

use App\Domain\Auth\Data\Session;
use App\Domain\Auth\Exceptions\AuthException;
use App\Domain\Users\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

/** Capped per (email, IP), and more loosely per email so many IPs still hit a limit. */
final class SignInWithPassword
{
    private const WINDOW = 15 * 60;

    public function __construct(private readonly StartSession $startSession) {}

    public function handle(string $email, string $password, string $ip, string $client, ?string $userAgent): Session
    {
        $ipKey = 'login|'.$email.'|'.$ip;
        $emailKey = 'login|'.$email;
        $knownIp = Cache::get('login-ip|'.$email) === $ip;
        if (RateLimiter::tooManyAttempts($ipKey, 10) || (! $knownIp && RateLimiter::tooManyAttempts($emailKey, 50))) {
            throw AuthException::tooManyAttempts(max(RateLimiter::availableIn($ipKey), RateLimiter::availableIn($emailKey)));
        }
        // counted before the hash is checked, so parallel guesses cannot all slip past the lock
        RateLimiter::hit($ipKey, self::WINDOW);
        RateLimiter::hit($emailKey, self::WINDOW);
        $user = User::query()->where('email', $email)->first();
        if ($user !== null && $user->password === null) {
            throw AuthException::useGoogle();
        }
        // an unknown email still pays for one hash, so timing does not tell it apart
        $valid = Hash::check($password, $user->password ?? $this->dummyHash());
        if ($user === null || ! $valid) {
            throw AuthException::invalidCredentials();
        }
        RateLimiter::clear($ipKey);
        Cache::put('login-ip|'.$email, $ip, now()->addDays(30));

        return $this->startSession->handle($user, $client, $userAgent);
    }

    private function dummyHash(): string
    {
        return Cache::rememberForever('auth-dummy-hash', fn () => Hash::make(Str::random(32)));
    }
}
