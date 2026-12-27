<?php

declare(strict_types=1);

namespace App\Http\Resources\V1\Auth;

use App\Domain\Auth\Data\Session;
use App\Support\SessionCookies;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Web gets cookies and no tokens in the body; mobile gets tokens and no cookies.
 *
 * @property Session $resource
 */
final class SessionResource extends JsonResource
{
    public function __construct(Session $session, private readonly string $client)
    {
        parent::__construct($session);
    }

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'user' => new UserResource($this->resource->user),
            'tokens' => $this->client === 'mobile'
                ? ['accessToken' => $this->resource->accessToken, 'refreshToken' => $this->resource->refreshToken]
                : null,
        ];
    }

    public function withResponse(Request $request, JsonResponse $response): void
    {
        if ($this->client === 'web') {
            foreach (SessionCookies::forSession($this->resource) as $cookie) {
                $response->headers->setCookie($cookie);
            }
        }
    }
}
