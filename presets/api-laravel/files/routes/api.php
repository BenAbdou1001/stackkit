<?php

use Illuminate\Support\Facades\Route;

Route::get('/v1/ping', fn () => ['data' => ['ok' => true]]); // public: health probe
