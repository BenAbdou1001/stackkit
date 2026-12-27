<?php

declare(strict_types=1);

namespace App\Support;

use App\Domain\Auth\Exceptions\AuthException;
use DomainException;
use Firebase\JWT\JWK;
use Firebase\JWT\JWT;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Http;
use InvalidArgumentException;
use UnexpectedValueException;

/** Google's OAuth redirect (state + PKCE) and ID token verification. */
final class Google
{
    private const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';

    private const TOKEN_URL = 'https://oauth2.googleapis.com/token';

    private const KEYS_URL = 'https://www.googleapis.com/oauth2/v3/certs';

    private const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

    private function redirectUri(): string
    {
        return Config::string('app.url').'/api/v1/auth/google/callback';
    }

    /** @return array{0: string, 1: string} client id and secret */
    private function web(): array
    {
        $id = config('services.google.client_id');
        $secret = config('services.google.client_secret');
        if (! is_string($id) || $id === '' || ! is_string($secret) || $secret === '') {
            throw AuthException::googleUnavailable();
        }

        return [$id, $secret];
    }

    public function authorizationUrl(string $state, string $verifier): string
    {
        return self::AUTH_URL.'?'.http_build_query([
            'client_id' => $this->web()[0],
            'redirect_uri' => $this->redirectUri(),
            'response_type' => 'code',
            'scope' => 'openid email profile',
            'prompt' => 'select_account',
            'state' => $state,
            'code_challenge' => rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '='),
            'code_challenge_method' => 'S256',
        ]);
    }

    /** Exchanges an authorization code for the ID token. */
    public function exchange(string $code, string $verifier): string
    {
        [$id, $secret] = $this->web();
        $idToken = Http::asForm()->timeout(10)->post(self::TOKEN_URL, [
            'code' => $code,
            'client_id' => $id,
            'client_secret' => $secret,
            'redirect_uri' => $this->redirectUri(),
            'grant_type' => 'authorization_code',
            'code_verifier' => $verifier,
        ])->json('id_token');
        if (! is_string($idToken)) {
            throw AuthException::googleInvalid();
        }

        return $idToken;
    }

    /**
     * Verifies signature, expiry, issuer and audience (any configured client id).
     *
     * @return array{sub: string, email: string, emailVerified: bool, name: string, picture: string|null}
     */
    public function verify(string $idToken): array
    {
        $audiences = array_values(array_filter((array) config('services.google.audiences')));
        if ($audiences === []) {
            throw AuthException::googleUnavailable();
        }
        $keys = Cache::remember('google-keys', 3600, fn () => Http::timeout(10)->get(self::KEYS_URL)->throw()->json());
        try {
            $claims = (array) JWT::decode($idToken, JWK::parseKeySet((array) $keys, 'RS256'));
        } catch (UnexpectedValueException|DomainException|InvalidArgumentException) {
            throw AuthException::googleInvalid();
        }
        $sub = $claims['sub'] ?? null;
        $email = $claims['email'] ?? null;
        if (! in_array($claims['iss'] ?? '', self::ISSUERS, true) || ! in_array($claims['aud'] ?? '', $audiences, true)
            || ! is_string($sub) || ! is_string($email) || ! isset($claims['exp'])) {
            throw AuthException::googleInvalid();
        }
        $email = strtolower($email);
        $name = is_string($claims['name'] ?? null) ? trim($claims['name']) : '';

        return [
            'sub' => $sub,
            'email' => $email,
            'emailVerified' => ($claims['email_verified'] ?? false) === true,
            'name' => mb_substr($name !== '' ? $name : strstr($email, '@', true).'', 0, 80),
            'picture' => is_string($claims['picture'] ?? null) ? $claims['picture'] : null,
        ];
    }
}
