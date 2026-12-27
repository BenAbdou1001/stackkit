<?php

declare(strict_types=1);

namespace App\Domain\Users\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\HasApiTokens;

/**
 * @property string $id
 * @property string $email
 * @property Carbon|null $email_verified_at
 * @property string $display_name
 * @property string|null $avatar_url
 * @property string|null $google_sub
 * @property string|null $password
 */
final class User extends Authenticatable
{
    use HasApiTokens;
    use HasUuids;

    protected $fillable = ['email', 'email_verified_at', 'display_name', 'avatar_url', 'google_sub', 'password'];

    protected $hidden = ['password', 'google_sub'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['email_verified_at' => 'datetime', 'password' => 'hashed'];
    }
}
