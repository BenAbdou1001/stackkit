<?php

use App\Http\Controllers\Api\V1\AuthController;
use Illuminate\Support\Facades\Route;

Route::get('/v1/ping', fn () => ['data' => ['ok' => true]]); // public: health probe

Route::middleware('throttle:30,1')->prefix('v1/auth')->controller(AuthController::class)->group(function () { // public: signing in
    Route::post('/register', 'register');
    Route::post('/login', 'login');
    Route::post('/refresh', 'refresh');
    Route::post('/logout', 'logout');
    Route::get('/google', 'google');
    Route::get('/google/callback', 'googleCallback');
    Route::post('/google/token', 'googleToken');
    Route::post('/password/forgot', 'forgotPassword');
    Route::post('/password/reset', 'resetPassword');
    Route::post('/email/verify', 'verifyEmail');
});

Route::middleware('auth:sanctum')->prefix('v1')->controller(AuthController::class)->group(function () {
    Route::get('/me', 'me');
    Route::put('/me/password', 'changePassword');
});
