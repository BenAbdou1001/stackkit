<?php

declare(strict_types=1);

namespace App\Domain\Users\Exceptions;

use App\Support\ApiException;

final class UsersException extends ApiException
{
    private static function make(int $status, int $code, string $key, string $message): self
    {
        return new self($status, $code, $key, 'users', $message);
    }

    public static function emailTaken(): self
    {
        return self::make(409, 51001, 'emailTaken', 'Email already registered');
    }

    public static function googleEmailUnverified(): self
    {
        return self::make(422, 51002, 'googleEmailUnverified', 'Google email is not verified');
    }

    public static function emailUnverified(): self
    {
        return self::make(409, 51004, 'emailUnverified', 'Verify this email with your password before signing in with Google');
    }
}
