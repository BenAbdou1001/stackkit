<?php

use App\Domain\Users\Models\User;
use App\Support\AuthMail;
use Illuminate\Support\Facades\Mail;

function account(): User
{
    return User::query()->create(['email' => 'a@example.com', 'password' => 'correct-horse-battery', 'display_name' => 'Ali']);
}

function mailedToken(): string
{
    $link = Mail::sent(AuthMail::class)->last()?->link ?? '';

    return explode('token=', $link)[1] ?? '';
}

it('mails a reset link to a known email only, and answers both the same', function () {
    Mail::fake();
    account();

    test()->postJson('/api/v1/auth/password/forgot', ['email' => 'a@example.com'])->assertStatus(202);
    test()->postJson('/api/v1/auth/password/forgot', ['email' => 'nobody@example.com'])->assertStatus(202);

    Mail::assertSentCount(1);
});

it('resets once: the link signs in, verifies the email and then stops working', function () {
    Mail::fake();
    account();
    test()->postJson('/api/v1/auth/password/forgot', ['email' => 'a@example.com']);
    $reset = fn () => test()->postJson('/api/v1/auth/password/reset', ['token' => mailedToken(), 'password' => 'a-brand-new-secret', 'client' => 'mobile']);

    $reset()->assertOk()->assertJsonPath('data.user.emailVerified', true);
    $reset()->assertStatus(422)->assertJsonPath('statusCodeKey', 'tokenInvalid');
});

it('changes the password only with the current one', function () {
    account();
    $token = test()->postJson('/api/v1/auth/login', ['email' => 'a@example.com', 'password' => 'correct-horse-battery', 'client' => 'mobile'])
        ->json('data.tokens.accessToken');
    $change = fn (string $current) => test()->withToken($token)->putJson('/api/v1/me/password', [
        'currentPassword' => $current, 'newPassword' => 'a-brand-new-secret', 'client' => 'mobile',
    ]);

    $change('wrong')->assertStatus(422)->assertJsonPath('statusCodeKey', 'passwordIncorrect');
    $change('correct-horse-battery')->assertOk();
});

it('confirms an email with the mailed link', function () {
    Mail::fake();
    test()->postJson('/api/v1/auth/register', ['email' => 'a@example.com', 'password' => 'correct-horse-battery', 'displayName' => 'Ali', 'client' => 'mobile']);

    test()->postJson('/api/v1/auth/email/verify', ['token' => mailedToken()])->assertNoContent();

    expect(User::query()->sole()->email_verified_at)->not->toBeNull();
});
