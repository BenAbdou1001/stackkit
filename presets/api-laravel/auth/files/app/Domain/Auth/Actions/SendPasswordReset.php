<?php

declare(strict_types=1);

namespace App\Domain\Auth\Actions;

use App\Domain\Users\Models\User;
use App\Support\AuthMail;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Mail;

final class SendPasswordReset
{
    public function __construct(private readonly IssueEmailToken $issue) {}

    public function handle(string $email): void
    {
        $user = User::query()->where('email', $email)->first();
        if ($user === null) {
            return;
        }
        $token = $this->issue->handle($user, 'password_reset', 60 * 60);
        Mail::to($user->email)->send(new AuthMail(
            'Reset your password',
            'We received a request to reset your password. The link works once, for one hour.',
            'Set a new password',
            Config::string('auth.web_origin').'/reset-password?token='.$token,
        ));
    }
}
