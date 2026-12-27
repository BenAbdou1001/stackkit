<?php

return [
    'paths' => ['api/*'],
    'allowed_methods' => ['*'],
    // the web app's origin: the browser refuses `*` for requests that carry cookies
    'allowed_origins' => [env('WEB_ORIGIN', 'http://localhost:{{webPort}}')],
    'allowed_origins_patterns' => [],
    'allowed_headers' => ['*'],
    'exposed_headers' => [],
    'max_age' => 0,
    'supports_credentials' => true,
];
