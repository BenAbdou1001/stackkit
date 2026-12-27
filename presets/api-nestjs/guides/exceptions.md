# Exceptions and status codes

## 1. Envelope

Every error answers:

```json
{
    "statusCode": 51001,
    "statusCodeKey": "notOpen",
    "module": "orders",
    "message": "This order can no longer be changed",
    "metadata": {}
}
```

`statusCode` is the 5-digit **app** code, not the HTTP status. Clients branch on `module` + `statusCodeKey`, never on `message`.

## 2. An exception

```ts
// exceptions/orders.not-open.exception.ts
/**
 * Raised when a change targets an order that is no longer open.
 * @public
 */
export class OrdersNotOpenException extends AppBaseException {
    readonly module = 'orders';
    readonly statusCode = EnumOrdersStatusCodeError.notOpen;
    readonly statusCodeKey = EnumOrdersStatusCodeError[this.statusCode];
    readonly httpStatus = HttpStatus.CONFLICT;

    constructor() {
        super('This order can no longer be changed');
    }
}
```

**Checked**: one class per file, `extends AppBaseException`, `module` equals the folder's module, the status code is an enum
member (never a literal), `statusCodeKey` is the enum reverse lookup. Feature code never throws Nest's HTTP exceptions. Only
domains throw. Unknown errors become `app.unknown` (500), logged, never sent.

## 3. HTTP status choice

| Situation | HTTP |
| --- | --- |
| invalid input shape | 422 (`request.validation`) |
| a product rule refuses the input | 422 |
| not signed in or bad token | 401 |
| CSRF or permission | 403 |
| not found **or belongs to another user** | 404 |
| already exists or conflicting state | 409 |
| rate limited | 429 |
| an upstream we depend on is down | 503 |

## 4. Status-code blocks

One 100-block per module, never reused; the generator takes the next free one (**checked**: 5 digits, unique, one block per
enum). The enum is `Enum<Module>StatusCodeError` in `enums/<module>.status-code.enum.ts`. `50000` is `app`, `50100` is
`request`; feature modules start at `51000`.

Related: [architecture](architecture.md), [http-routing](http-routing.md).
