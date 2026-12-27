<?php

use App\Domain\Users\Models\User;

return [
    'defaults' => ['guard' => 'web'],
    'guards' => ['web' => ['driver' => 'session', 'provider' => 'users']],
    'providers' => ['users' => ['driver' => 'eloquent', 'model' => User::class]],

    // seconds
    'access_ttl' => (int) env('ACCESS_TTL', 900),
    'refresh_ttl' => (int) env('REFRESH_TTL', 2592000),
    // where emailed links and the Google redirect send the browser
    'web_origin' => env('WEB_ORIGIN', 'http://localhost:{{webPort}}'),
];
