<?php

declare(strict_types=1);

namespace App\Domain\Auth\Actions;

use App\Domain\Auth\Data\Session;
use App\Domain\Auth\Exceptions\AuthException;
use App\Domain\Users\Exceptions\UsersException;
use App\Domain\Users\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;

final class RegisterUser
{
    public function __construct(
        private readonly StartSession $startSession,
        private readonly SendVerificationEmail $sendVerification,
    ) {}

    public function handle(string $email, string $password, string $displayName, string $client, ?string $userAgent): Session
    {
        $existing = User::query()->where('email', $email)->first();
        if ($existing !== null) {
            throw $existing->password === null ? AuthException::useGoogle() : UsersException::emailTaken();
        }
        try {
            $user = User::query()->create(['email' => $email, 'password' => $password, 'display_name' => $displayName]);
        } catch (UniqueConstraintViolationException) {
            throw UsersException::emailTaken();
        }
        // the account exists; a lost email must not fail the sign-up
        rescue(fn () => $this->sendVerification->handle($user));

        return $this->startSession->handle($user, $client, $userAgent);
    }
}
