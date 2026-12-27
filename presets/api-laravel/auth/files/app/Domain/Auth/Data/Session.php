<?php

declare(strict_types=1);

namespace App\Domain\Auth\Data;

use App\Domain\Users\Models\User;

/** A user with the tokens just issued for them. */
final readonly class Session
{
    public function __construct(
        public User $user,
        public string $accessToken,
        public string $refreshToken,
    ) {}
}
