<?php

declare(strict_types=1);

namespace App\Http\Requests\Api\V1\Auth;

use Illuminate\Foundation\Http\FormRequest;

final class ChangePasswordRequest extends FormRequest
{
    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return [
            'currentPassword' => ['required', 'string', 'max:128'],
            'newPassword' => ['required', 'string', 'min:10', 'max:128'],
            'client' => ['required', 'in:web,mobile'],
        ];
    }
}
