# HTTP API

```php
// routes/api.php
Route::middleware('auth:sanctum')->prefix('v1')->group(function () {
    Route::post('/orders/cancel/{order}', [OrderController::class, 'cancel']);
});

// app/Http/Requests/Api/V1/Orders/CancelOrderRequest.php
final class CancelOrderRequest extends FormRequest
{
    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return ['reason' => ['required', 'string', 'max:500']];
    }
}

// app/Http/Controllers/Api/V1/OrderController.php
final class OrderController extends Controller
{
    public function cancel(
        CancelOrderRequest $request,
        CancelOrder $action,
        #[CurrentUser] User $user,
        string $order,
    ): OrderResource {
        return new OrderResource($action->handle($user, $order, $request->string('reason')->toString()));
    }
}
```

## Rules

- Controllers are thin (**checked**): a FormRequest validates, one Action runs, a Resource answers.
- Routes live in `routes/api.php` under `/v1`. Path style: `/<module>/<verb>[/{id}]`.
- Every response is `{ data }`; lists are paginated.
- Resource keys are snake_case (**checked**). The exception is `Resources/V1/Auth`, whose camelCase contract the clients share.
- Normalise in `prepareForValidation` (trim, lower-case emails). Rules that need data belong to the Action.
- With sign-in, every route is guarded; a public one says why with `// public: <reason>` (**checked**).
- Status codes: 200 reads and actions, 201 creates, 204 empty.

## Endpoints

Keep this table current: the clients are written against it.

| Method | Path | Access | Does | Issue |
| --- | --- | --- | --- | --- |
