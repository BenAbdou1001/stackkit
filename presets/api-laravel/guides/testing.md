# Testing

Pest only, `it()` syntax (**checked**). Feature tests live in `tests/Feature/<Module>`, one file per Action or flow.

```php
it('cancels only an open order', function () {
    $order = Order::factory()->shipped()->create();

    test()->actingAs($order->user)
        ->postJson("/api/v1/orders/cancel/{$order->id}", ['reason' => 'late'])
        ->assertConflict()
        ->assertJsonPath('statusCodeKey', 'notOpen');
});

it('hides another user\'s order', function () {
    $order = Order::factory()->create();

    test()->actingAs(User::factory()->create())
        ->postJson("/api/v1/orders/cancel/{$order->id}", ['reason' => 'x'])
        ->assertNotFound();
});

it('charges shipping under the free limit', function (int $subtotal, int $shipping) {
    expect(Shipping::cents($subtotal))->toBe($shipping);
})->with([[0, 500], [4_999, 500], [5_000, 0]]);
```

## Rules

- Each acceptance criterion has a test that fails without the change.
- Cover each boundary of a rule: below, at, above.
- Factories build the data; write one with each model.
- `Carbon::setTestNow` pins time. Fake mail, queues and HTTP (`Mail::fake`, `Queue::fake`, `Http::fake`); no test calls the
  internet.
