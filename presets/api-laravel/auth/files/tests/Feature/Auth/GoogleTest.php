<?php

use App\Domain\Users\Models\User;
use Firebase\JWT\JWT;
use Illuminate\Support\Facades\Http;

function base64Url(string $bytes): string
{
    return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
}

/** Stubs Google's keys and returns a signer of ID tokens. */
function google(): Closure
{
    config(['services.google' => ['client_id' => 'web-id', 'client_secret' => 's', 'audiences' => ['web-id']]]);
    $key = openssl_pkey_new(['private_key_bits' => 2048]);
    $details = openssl_pkey_get_details($key);
    openssl_pkey_export($key, $private);
    Http::fake(['www.googleapis.com/*' => Http::response(['keys' => [[
        'kty' => 'RSA', 'kid' => 'k1', 'alg' => 'RS256',
        'n' => base64Url($details['rsa']['n']), 'e' => base64Url($details['rsa']['e']),
    ]]])]);

    return fn (array $claims = []) => JWT::encode([
        'iss' => 'https://accounts.google.com', 'aud' => 'web-id', 'sub' => 'g-1', 'email' => 'a@example.com',
        'email_verified' => true, 'name' => 'Ghada', 'exp' => time() + 300, ...$claims,
    ], $private, 'RS256', 'k1');
}

$send = fn (string $token) => test()->postJson('/api/v1/auth/google/token', ['idToken' => $token]);

it('creates a verified account without a password', function () use ($send) {
    $send(google()())->assertOk()
        ->assertJsonPath('data.user.hasGoogle', true)
        ->assertJsonPath('data.user.hasPassword', false);
});

it('refuses an unknown audience and a forged token', function () use ($send) {
    $sign = google();

    $send($sign(['aud' => 'someone-else']))->assertUnauthorized();
    $send('a.b.c')->assertUnauthorized();
});

it('never links Google to a password account whose email nobody verified', function () use ($send) {
    $sign = google();
    User::query()->create(['email' => 'a@example.com', 'password' => 'correct-horse-battery', 'display_name' => 'Ali']);

    $send($sign())->assertStatus(409)->assertJsonPath('statusCodeKey', 'emailUnverified');
});

it('goes back to the login page when the state does not match', function () {
    google();

    test()->get('/api/v1/auth/google/callback?code=x&state=forged')
        ->assertRedirect('http://localhost:{{webPort}}/login?error=google');
});
