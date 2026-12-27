<?php

return [
    'google' => [
        'client_id' => env('GOOGLE_WEB_CLIENT_ID'),
        'client_secret' => env('GOOGLE_WEB_CLIENT_SECRET'),
        // every configured client id is an accepted ID token audience
        'audiences' => [env('GOOGLE_WEB_CLIENT_ID'), env('GOOGLE_IOS_CLIENT_ID'), env('GOOGLE_ANDROID_CLIENT_ID')],
    ],
];
