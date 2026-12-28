# Errors

## Three kinds, three tools

| Situation | Tool |
| --- | --- |
| Something may be absent | `std::optional<T>` |
| An operation is refused for a reason the caller handles | a value or an error enum in a `std::variant` |
| Something the caller cannot handle (disk broken, bug) | an exception, or `assert` for a bug |

```cpp
enum class PlaceError : std::uint8_t { NotFound, AlreadyPlaced, Empty };
using PlaceResult = std::variant<Order, PlaceError>;

PlaceResult OrderService::place(OrderId id) {
    auto order = store_.find(id);
    if (!order) return PlaceError::NotFound;
    if (order->state != OrderState::Draft) return PlaceError::AlreadyPlaced;
    if (order->total.cents == 0) return PlaceError::Empty;

    order->state = OrderState::Placed;
    store_.save(*order);
    return *order;
}
```

## Rules

- Exceptions derive from `std::exception`, are thrown by value and caught by `const&`.
- Nothing throws across a thread, a C interface, a destructor or a process boundary. Catch there and convert.
- Never an empty `catch`. Catch only where something can be done: add context, convert, or report and stop.
- A message says what failed, on what, and what to do. It never contains a secret or another user's data.
- A failure leaves nothing half written: write to a temporary file, then rename; use a transaction.
- Every error value has a test that produces it.
