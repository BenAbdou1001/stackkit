<?php

declare(strict_types=1);

namespace App\Support;

use RuntimeException;

/** The base of every domain error: rendered into the one error body in bootstrap/app.php. */
class ApiException extends RuntimeException
{
    /** @param array<string, mixed> $metadata */
    public function __construct(
        public readonly int $status,
        public readonly int $statusCode,
        public readonly string $statusCodeKey,
        public readonly string $module,
        string $message,
        public readonly array $metadata = [],
    ) {
        parent::__construct($message);
    }

    /** @return array<string, mixed> */
    public function body(): array
    {
        return array_filter([
            'statusCode' => $this->statusCode,
            'statusCodeKey' => $this->statusCodeKey,
            'module' => $this->module,
            'message' => $this->getMessage(),
            'metadata' => $this->metadata,
        ]);
    }
}
