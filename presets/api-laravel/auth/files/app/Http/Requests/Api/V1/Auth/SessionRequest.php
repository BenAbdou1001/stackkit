<?php

declare(strict_types=1);

namespace App\Http\Requests\Api\V1\Auth;

use Illuminate\Foundation\Http\FormRequest;

final class SessionRequest extends FormRequest
{
    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return [
            'client' => ['required', 'in:web,mobile'],
            'refreshToken' => ['sometimes', 'string', 'max:256'],
        ];
    }
}
