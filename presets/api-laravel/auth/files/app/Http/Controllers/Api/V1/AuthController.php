<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Auth\Actions\ChangePassword;
use App\Domain\Auth\Actions\EndSession;
use App\Domain\Auth\Actions\RefreshSession;
use App\Domain\Auth\Actions\RegisterUser;
use App\Domain\Auth\Actions\RequestPasswordReset;
use App\Domain\Auth\Actions\ResetPassword;
use App\Domain\Auth\Actions\SignInWithGoogle;
use App\Domain\Auth\Actions\SignInWithPassword;
use App\Domain\Auth\Actions\VerifyEmail;
use App\Domain\Auth\Data\Session;
use App\Domain\Users\Models\User;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Auth\ChangePasswordRequest;
use App\Http\Requests\Api\V1\Auth\ForgotPasswordRequest;
use App\Http\Requests\Api\V1\Auth\GoogleTokenRequest;
use App\Http\Requests\Api\V1\Auth\LoginRequest;
use App\Http\Requests\Api\V1\Auth\RegisterRequest;
use App\Http\Requests\Api\V1\Auth\ResetPasswordRequest;
use App\Http\Requests\Api\V1\Auth\SessionRequest;
use App\Http\Requests\Api\V1\Auth\VerifyEmailRequest;
use App\Http\Resources\V1\Auth\SessionResource;
use App\Http\Resources\V1\Auth\UserResource;
use App\Support\Google;
use App\Support\SessionCookies;
use Illuminate\Container\Attributes\CurrentUser;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Str;

final class AuthController extends Controller
{
    private function session(Session $session, string $client, int $status = 200): JsonResponse
    {
        return (new SessionResource($session, $client))->response()->setStatusCode($status);
    }

    private function presented(SessionRequest $request): ?string
    {
        $token = $request->string('client')->toString() === 'web'
            ? $request->cookie(SessionCookies::REFRESH)
            : $request->input('refreshToken');

        return is_string($token) ? $token : null;
    }

    public function register(RegisterRequest $request, RegisterUser $action): JsonResponse
    {
        $client = $request->string('client')->toString();

        return $this->session($action->handle(
            $request->string('email')->toString(),
            $request->string('password')->toString(),
            $request->string('displayName')->toString(),
            $client,
            $request->userAgent(),
        ), $client, 201);
    }

    public function login(LoginRequest $request, SignInWithPassword $action): JsonResponse
    {
        $client = $request->string('client')->toString();

        return $this->session($action->handle(
            $request->string('email')->toString(),
            $request->string('password')->toString(),
            (string) $request->ip(),
            $client,
            $request->userAgent(),
        ), $client);
    }

    public function refresh(SessionRequest $request, RefreshSession $action): JsonResponse
    {
        $client = $request->string('client')->toString();

        return $this->session($action->handle($this->presented($request), $client, $request->userAgent()), $client);
    }

    public function logout(SessionRequest $request, EndSession $action): Response
    {
        $action->handle($this->presented($request));
        $response = response()->noContent();
        if ($request->string('client')->toString() === 'web') {
            foreach (SessionCookies::cleared() as $cookie) {
                $response->headers->setCookie($cookie);
            }
        }

        return $response;
    }

    public function google(Google $google): RedirectResponse
    {
        $state = Str::random(32);
        $verifier = Str::random(64);

        return redirect()->away($google->authorizationUrl($state, $verifier))->withCookie(
            SessionCookies::make(SessionCookies::OAUTH, $state.'.'.$verifier, 600, SessionCookies::OAUTH_PATH),
        );
    }

    /** Always a redirect, never JSON: the web login page on any failure, else the app. */
    public function googleCallback(Request $request, Google $google, SignInWithGoogle $action): RedirectResponse
    {
        $web = Config::string('auth.web_origin');
        [$state, $verifier] = array_pad(explode('.', (string) $request->cookie(SessionCookies::OAUTH), 2), 2, '');
        $code = $request->query('code');
        $session = null;
        if ($state !== '' && is_string($code) && hash_equals($state, (string) $request->query('state'))) {
            $session = rescue(fn () => $action->handle($google->exchange($code, $verifier), 'web', $request->userAgent()));
        }
        $response = redirect()->away($session instanceof Session ? $web.'/' : $web.'/login?error=google');
        $response->headers->setCookie(SessionCookies::make(SessionCookies::OAUTH, '', 0, SessionCookies::OAUTH_PATH));
        if ($session instanceof Session) {
            foreach (SessionCookies::forSession($session) as $cookie) {
                $response->headers->setCookie($cookie);
            }
        }

        return $response;
    }

    public function googleToken(GoogleTokenRequest $request, SignInWithGoogle $action): JsonResponse
    {
        return $this->session(
            $action->handle($request->string('idToken')->toString(), 'mobile', $request->userAgent()),
            'mobile',
        );
    }

    public function forgotPassword(ForgotPasswordRequest $request, RequestPasswordReset $action): Response
    {
        $action->handle($request->string('email')->toString());

        return response()->noContent(202);
    }

    public function resetPassword(ResetPasswordRequest $request, ResetPassword $action): JsonResponse
    {
        $client = $request->string('client')->toString();

        return $this->session($action->handle(
            $request->string('token')->toString(),
            $request->string('password')->toString(),
            $client,
            $request->userAgent(),
        ), $client);
    }

    public function verifyEmail(VerifyEmailRequest $request, VerifyEmail $action): Response
    {
        $action->handle($request->string('token')->toString());

        return response()->noContent();
    }

    public function me(#[CurrentUser] User $user): UserResource
    {
        return new UserResource($user);
    }

    public function changePassword(ChangePasswordRequest $request, #[CurrentUser] User $user, ChangePassword $action): JsonResponse
    {
        $client = $request->string('client')->toString();

        return $this->session($action->handle(
            $user,
            $request->string('currentPassword')->toString(),
            $request->string('newPassword')->toString(),
            $client,
            $request->userAgent(),
        ), $client);
    }
}
