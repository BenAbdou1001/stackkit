# Types and ownership

## Ownership is visible in the type

| Need | Type |
| --- | --- |
| Value | the object itself: the default |
| One owner on the heap | `std::unique_ptr<T>` |
| Shared lifetime, rarely | `std::shared_ptr<T>`, with a reason in a comment |
| Borrow, required | `T&` or `const T&` |
| Borrow, optional | `T*` |
| Borrow a range or text | `std::span<T>`, `std::string_view` |

- No `new` or `delete`. No owning raw pointer. `std::make_unique`.
- Every resource (file, lock, socket, handle) is owned by a type whose destructor releases it. Prefer the rule of zero.
- A `string_view` or `span` never outlives what it points at: do not store one in an object.

```cpp
struct FileCloser {
    void operator()(std::FILE* file) const noexcept { std::fclose(file); }
};
using File = std::unique_ptr<std::FILE, FileCloser>;
```

## Make wrong values impossible to write

```cpp
enum class OrderState : std::uint8_t { Draft, Placed, Cancelled };

struct OrderId {                     // not an int that can be swapped with another int
    std::int64_t value = 0;
    auto operator<=>(const OrderId&) const = default;
};

struct Money {                       // never floating point for money
    std::int64_t cents = 0;
};
```

- `enum class`, never plain `enum`. A `switch` over one has no `default`, so a new value is a warning.
- Single-argument constructors are `explicit`.
- Member variables have initialisers. Data that must stay consistent is private; plain data is a `struct`.
- `const` by default. `[[nodiscard]]` on anything whose result must not be ignored. `noexcept` on moves and destructors.
- Pass small values by value, large ones by `const&`, sinks by value then `std::move`.
- No C arrays, C casts, `reinterpret_cast` outside `platform` or a parser, or macros where a function or `constexpr` works.
