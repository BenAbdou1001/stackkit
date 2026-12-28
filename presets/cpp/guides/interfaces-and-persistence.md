# Interfaces and persistence

## The domain owns the interface

The library with the rules says what it needs. The library with the database implements it. So the arrow points at the domain,
and tests run without a database.

```cpp
// libs/core/include/{{ns}}/core/order_store.hpp
namespace {{ns}}::core {

struct Order {
    OrderId id;
    Money total;
    OrderState state = OrderState::Draft;
};

class OrderStore {
public:
    virtual ~OrderStore() = default;
    [[nodiscard]] virtual std::optional<Order> find(OrderId id) const = 0;
    virtual void save(const Order& order) = 0;
};

} // namespace {{ns}}::core
```

```cpp
// libs/core: the rules take the interface, never a concrete database
class OrderService {
public:
    explicit OrderService(OrderStore& store) : store_{store} {}
    [[nodiscard]] PlaceResult place(OrderId id);

private:
    OrderStore& store_;
};
```

```cpp
// libs/storage: the only place that knows SQL
class SqliteOrders final : public core::OrderStore {
public:
    explicit SqliteOrders(const std::filesystem::path& file);
    [[nodiscard]] std::optional<core::Order> find(core::OrderId id) const override;
    void save(const core::Order& order) override;
};
```

## Rules

- **A store reads and writes. It decides nothing.** No rule, permission or calculation inside a query class.
- **The interface speaks domain types**, never rows, statements or driver handles.
- **One store per aggregate**, named after what it holds. Not one class per table and not one `Database` god class.
- "Not found" is `std::optional`; a broken database is an exception ([errors](errors.md)).
- A write that must be all or nothing is one method or one transaction object, not two calls the caller must pair.
- Tests of the rules use a small in-memory store written in the test folder. Tests of the SQL store use a real database file.
- Add an interface for a boundary that needs one (disk, network, clock, another process). Not for every class.

## SQLite, when it is the database

WAL mode, one writer, prepared statements with bound values (never strings glued into SQL), foreign keys on, numbered
migrations applied in a transaction, and a copy of the file before a migration.
