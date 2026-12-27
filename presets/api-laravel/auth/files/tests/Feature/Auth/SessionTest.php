<?php

use App\Domain\Users\Models\User;

const PASSWORD = 'correct-horse-battery';

function register(string $email, string $client = 'mobile')
{
    return test()->postJson('/api/v1/auth/register', [
        'email' => $email, 'password' => PASSWORD, 'displayName' => 'Ali', 'client' => $client,
    ]);
}

it('rotates the refresh token and revokes the family on reuse', function () {
    $first = register('a@example.com')->assertCreated()
        ->assertJsonPath('data.user.emailVerified', false)
        ->json('data.tokens.refreshToken');
    $refresh = fn (string $token) => test()->postJson('/api/v1/auth/refresh', ['client' => 'mobile', 'refreshToken' => $token]);

    $second = $refresh($first)->assertOk()->json('data.tokens.refreshToken');

    $refresh($first)->assertUnauthorized()->assertJsonPath('statusCodeKey', 'refreshReused');
    $refresh($second)->assertUnauthorized();
});

it('answers /me with a bearer token and 401 without one', function () {
    $token = register('a@example.com')->json('data.tokens.accessToken');

    test()->getJson('/api/v1/me')->assertUnauthorized()->assertJsonPath('statusCodeKey', 'unauthorized');
    test()->withToken($token)->getJson('/api/v1/me')->assertOk()->assertJsonPath('data.hasPassword', true);
});

it('gives the web client cookies, no tokens, and requires the CSRF header', function () {
    $login = register('a@example.com', 'web')->assertCreated()->assertJsonPath('data.tokens', null);
    $cookies = fn (string $name) => (string) $login->getCookie($name, false)?->getValue();
    expect($login->getCookie('{{name}}_at', false)?->isHttpOnly())->toBeTrue();
    expect($login->getCookie('{{name}}_csrf', false)?->isHttpOnly())->toBeFalse();
    $jar = ['{{name}}_rt' => $cookies('{{name}}_rt'), '{{name}}_csrf' => $cookies('{{name}}_csrf')];
    $send = fn (array $headers) => test()->withUnencryptedCookies($jar)->withCredentials()
        ->postJson('/api/v1/auth/refresh', ['client' => 'web'], $headers);

    $send([])->assertForbidden();
    $send(['x-csrf-token' => $jar['{{name}}_csrf']])->assertOk();
});

it('locks an email after 10 failures, even for the right password', function () {
    register('a@example.com');
    $login = fn (string $password) => test()->postJson('/api/v1/auth/login', ['email' => 'a@example.com', 'password' => $password, 'client' => 'mobile']);
    foreach (range(1, 10) as $ignored) {
        $login('not-the-password')->assertUnauthorized();
    }

    $login(PASSWORD)->assertStatus(429)->assertJsonPath('statusCodeKey', 'tooManyAttempts');
});

it('refuses a taken email whatever its case, and a short password', function () {
    register('a@example.com');

    register('A@Example.com')->assertStatus(409)->assertJsonPath('statusCodeKey', 'emailTaken');
    test()->postJson('/api/v1/auth/register', ['email' => 'b@example.com', 'password' => 'short', 'displayName' => 'B', 'client' => 'web'])
        ->assertStatus(422)->assertJsonPath('statusCodeKey', 'validation');
    expect(User::query()->count())->toBe(1);
});
