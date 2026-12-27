<?php

declare(strict_types=1);

namespace App\Domain\Auth\Exceptions;

use App\Support\ApiException;

final class AuthException extends ApiException
{
    private static function make(int $status, int $code, string $key, string $message): self
    {
        return new self($status, $code, $key, 'auth', $message);
    }

    public static function invalidCredentials(): self
    {
        return self::make(401, 51100, 'invalidCredentials', 'Wrong email or password');
    }

    public static function refreshInvalid(): self
    {
        return self::make(401, 51101, 'refreshInvalid', 'Sign in again');
    }

    public static function refreshReused(): self
    {
        return self::make(401, 51102, 'refreshReused', 'Sign in again');
    }

    public static function tokenInvalid(): self
    {
        return self::make(422, 51104, 'tokenInvalid', 'This link is invalid or expired');
    }

    public static function useGoogle(): self
    {
        return self::make(409, 51105, 'useGoogle', 'This account signs in with Google');
    }

    public static function tooManyAttempts(int $retryAfterSeconds): self
    {
        return new self(429, 51106, 'tooManyAttempts', 'auth', 'Too many attempts', ['retryAfterSeconds' => $retryAfterSeconds]);
    }

    public static function passwordIncorrect(): self
    {
        return self::make(422, 51107, 'passwordIncorrect', 'The current password is wrong');
    }

    public static function googleInvalid(): self
    {
        return self::make(401, 51108, 'googleInvalid', 'Google refused the sign-in');
    }

    public static function googleUnavailable(): self
    {
        return self::make(503, 51109, 'googleUnavailable', 'Google sign-in is not available');
    }
}
