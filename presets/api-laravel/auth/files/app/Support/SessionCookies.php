<?php

declare(strict_types=1);

namespace App\Support;

use App\Domain\Auth\Data\Session;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Cookie;

/** The cookies of the web client: `httpOnly` access and refresh tokens, and the readable CSRF value. */
final class SessionCookies
{
    public const ACCESS = '{{name}}_at';

    public const REFRESH = '{{name}}_rt';

    public const CSRF = '{{name}}_csrf';

    public const OAUTH = '{{name}}_oauth';

    public const REFRESH_PATH = '/api/v1/auth';

    public const OAUTH_PATH = '/api/v1/auth/google';

    public static function make(string $name, string $value, int $seconds, string $path = '/', bool $httpOnly = true): Cookie
    {
        $secure = str_starts_with(Config::string('app.url'), 'https:');

        return new Cookie($name, $value, $seconds > 0 ? time() + $seconds : 1, $path, null, $secure, $httpOnly, false, 'lax');
    }

    /** @return list<Cookie> */
    public static function forSession(Session $session): array
    {
        $access = Config::integer('auth.access_ttl');
        $refresh = Config::integer('auth.refresh_ttl');

        return [
            self::make(self::ACCESS, $session->accessToken, $access),
            self::make(self::REFRESH, $session->refreshToken, $refresh, self::REFRESH_PATH),
            self::make(self::CSRF, Str::random(43), $refresh, '/', false),
        ];
    }

    /** @return list<Cookie> */
    public static function cleared(): array
    {
        return [
            self::make(self::ACCESS, '', 0),
            self::make(self::REFRESH, '', 0, self::REFRESH_PATH),
            self::make(self::CSRF, '', 0, '/', false),
        ];
    }
}
