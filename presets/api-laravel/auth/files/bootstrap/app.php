<?php

use App\Http\Middleware\CookieAuthentication;
use App\Support\ApiException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->api(prepend: [CookieAuthentication::class]);
        // an API answers 401: there is no login page to redirect to
        $middleware->redirectGuestsTo(fn () => null);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(fn (Request $request) => $request->is('api/*') || $request->expectsJson());
        $exceptions->render(fn (ApiException $e) => response()->json($e->body(), $e->status));
        $exceptions->render(fn (AuthenticationException $e) => response()->json(
            (new ApiException(401, 50001, 'unauthorized', 'app', 'Authentication required'))->body(), 401,
        ));
        $exceptions->render(fn (ValidationException $e) => response()->json([
            'statusCode' => 50100,
            'statusCodeKey' => 'validation',
            'module' => 'request',
            'message' => $e->getMessage(),
            'errors' => collect($e->errors())->map(fn (array $messages, string $path) => ['path' => $path, 'message' => $messages[0]])->values(),
        ], 422));
    })->create();
