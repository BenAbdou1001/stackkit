# Errors and contract

Every error answers one body:

```json
{ "statusCode": 51201, "statusCodeKey": "notOpen", "module": "orders", "message": "This order can no longer be changed" }
```

Domain exceptions extend `App\Support\ApiException`, one class per module with a named constructor per error:

```php
final class OrdersException extends ApiException
{
    public static function notFound(): self
    {
        return new self(404, 51200, 'notFound', 'orders', 'Order not found');
    }

    public static function notOpen(): self
    {
        return new self(409, 51201, 'notOpen', 'orders', 'This order can no longer be changed');
    }
}
```

`ApiException` ships with sign-in. Without it, create it once before the first domain exception:

```php
// app/Support/ApiException.php
class ApiException extends RuntimeException
{
    public function __construct(
        public readonly int $status,
        public readonly int $statusCode,
        public readonly string $statusCodeKey,
        public readonly string $module,
        string $message,
    ) {
        parent::__construct($message);
    }
}

// bootstrap/app.php, inside withExceptions
$exceptions->render(fn (ApiException $e) => response()->json([
    'statusCode' => $e->statusCode,
    'statusCodeKey' => $e->statusCodeKey,
    'module' => $e->module,
    'message' => $e->getMessage(),
], $e->status));
```

## Rules

- Never `abort()` or hand-built error JSON (**checked**).
- `statusCode` is the app code, not the HTTP one: one block of 100 per module, never reused.
- Clients branch on `module` + `statusCodeKey`, never on `message`.
- HTTP status: 401 not signed in, 403 not allowed, 404 not found or another user's, 409 conflict, 422 invalid input or refused
  rule, 429 rate limited, 503 an upstream is down.
- A change to a request or response updates every client in the same change.
