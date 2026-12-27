<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Support\ApiException;
use App\Support\SessionCookies;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Lets the web client authenticate with its cookie. A mutation that carries session cookies must echo the CSRF cookie
 * in a header; then the access cookie is read as the bearer token.
 */
final class CookieAuthentication
{
    public function handle(Request $request, Closure $next): Response
    {
        $access = $request->cookie(SessionCookies::ACCESS);
        $hasSession = is_string($access) || is_string($request->cookie(SessionCookies::REFRESH));
        if ($request->bearerToken() !== null || ! $hasSession) {
            return $next($request);
        }
        if (! $request->isMethodSafe()) {
            $cookie = $request->cookie(SessionCookies::CSRF);
            $header = $request->header('x-csrf-token');
            if (! is_string($cookie) || ! is_string($header) || ! hash_equals($cookie, $header)) {
                throw new ApiException(403, 50003, 'forbidden', 'app', 'CSRF token missing or invalid');
            }
        }
        if (is_string($access)) {
            $request->headers->set('Authorization', 'Bearer '.$access);
        }

        return $next($request);
    }
}
