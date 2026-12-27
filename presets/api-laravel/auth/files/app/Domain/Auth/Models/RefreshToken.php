<?php

declare(strict_types=1);

namespace App\Domain\Auth\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property string $user_id
 * @property string $family_id
 * @property Carbon $expires_at
 * @property Carbon|null $revoked_at
 */
final class RefreshToken extends Model
{
    protected $fillable = ['user_id', 'family_id', 'token_hash', 'client', 'user_agent', 'expires_at', 'revoked_at'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['expires_at' => 'datetime', 'revoked_at' => 'datetime'];
    }
}
