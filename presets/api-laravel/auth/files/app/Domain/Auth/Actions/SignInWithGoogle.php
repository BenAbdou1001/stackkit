<?php

declare(strict_types=1);

namespace App\Domain\Auth\Actions;

use App\Domain\Auth\Data\Session;
use App\Domain\Users\Exceptions\UsersException;
use App\Domain\Users\Models\User;
use App\Support\Google;

/** The same verified email is one user: an existing account gets Google linked instead of a second one. */
final class SignInWithGoogle
{
    public function __construct(
        private readonly Google $google,
        private readonly StartSession $startSession,
    ) {}

    public function handle(string $idToken, string $client, ?string $userAgent): Session
    {
        return $this->startSession->handle($this->resolve($idToken), $client, $userAgent);
    }

    private function resolve(string $idToken): User
    {
        $profile = $this->google->verify($idToken);
        $bySub = User::query()->where('google_sub', $profile['sub'])->first();
        if ($bySub !== null) {
            return $bySub;
        }
        if (! $profile['emailVerified']) {
            throw UsersException::googleEmailUnverified();
        }
        $byEmail = User::query()->where('email', $profile['email'])->first();
        if ($byEmail === null) {
            return User::query()->create([
                'email' => $profile['email'],
                'display_name' => $profile['name'],
                'avatar_url' => $profile['picture'],
                'google_sub' => $profile['sub'],
                'email_verified_at' => now(),
            ]);
        }
        // the email already belongs to another Google identity: never silently re-link it
        if ($byEmail->google_sub !== null) {
            throw UsersException::emailTaken();
        }
        // nobody proved owning this email, so its password may be a squatter's (pre-hijacking)
        if ($byEmail->email_verified_at === null) {
            throw UsersException::emailUnverified();
        }
        $byEmail->update(['google_sub' => $profile['sub']]);

        return $byEmail;
    }
}
