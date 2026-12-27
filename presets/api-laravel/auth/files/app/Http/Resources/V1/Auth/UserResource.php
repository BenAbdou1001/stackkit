<?php

declare(strict_types=1);

namespace App\Http\Resources\V1\Auth;

use App\Domain\Users\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * camelCase: the auth contract is shared with the web and mobile clients.
 *
 * @property User $resource
 */
final class UserResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->resource->id,
            'email' => $this->resource->email,
            'emailVerified' => $this->resource->email_verified_at !== null,
            'displayName' => $this->resource->display_name,
            'avatarUrl' => $this->resource->avatar_url,
            'hasPassword' => $this->resource->password !== null,
            'hasGoogle' => $this->resource->google_sub !== null,
        ];
    }
}
