<?php

declare(strict_types=1);

namespace App\Domain\Auth\Actions;

use App\Domain\Users\Models\User;
use App\Support\AuthMail;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Mail;

final class SendVerificationEmail
{
    public function __construct(private readonly IssueEmailToken $issue) {}

    public function handle(User $user): void
    {
        $token = $this->issue->handle($user, 'email_verification', 24 * 60 * 60);
        Mail::to($user->email)->send(new AuthMail(
            'Confirm your email',
            'Confirm your email address to finish your account. The link works once, for 24 hours.',
            'Confirm email',
            Config::string('auth.web_origin').'/verify-email?token='.$token,
        ));
    }
}
