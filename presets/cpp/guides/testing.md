# Testing

Catch2, found by `catch_discover_tests`, run with `ctest`.

| Where | What |
| --- | --- |
| `libs/<name>/tests/` | unit tests of one library |
| `tests/integration/` | programs or several libraries together |
| `tests/simulation/` | several actors over an unreliable network |
| `tests/golden/` | reference outputs |
| `tests/fuzz/` | one target per reader of untrusted input |
| `tests/compat/` | files and messages from each release |
| `tests/faults/` | full disk, killed process |
| `tests/perf/` | timed runs |

## Rules

- Every behaviour change has a test that fails without it.
- Test through the public header. A private header in a test means the design needs a look.
- A fake is a small class written in the test folder that implements the interface. No mocking library.
- No sleeps, no real network, no real clock: pass them in.
- Never delete or skip a failing test to get green.

```cpp
namespace {
class FakeOrders final : public {{ns}}::core::OrderStore {
public:
    std::optional<{{ns}}::core::Order> find({{ns}}::core::OrderId) const override { return order; }
    void save(const {{ns}}::core::Order& saved) override { order = saved; }
    std::optional<{{ns}}::core::Order> order;
};
} // namespace

TEST_CASE("an order that does not exist cannot be placed") {
    FakeOrders store;
    {{ns}}::core::OrderService service{store};

    const auto result = service.place({{ns}}::core::OrderId{1});

    REQUIRE(std::get<{{ns}}::core::PlaceError>(result) == {{ns}}::core::PlaceError::NotFound);
}
```

A fuzz target is one function:

```cpp
extern "C" int LLVMFuzzerTestOneInput(const std::uint8_t* data, std::size_t size) {
    (void){{ns}}::net::parse(std::as_bytes(std::span{data, size}));
    return 0;
}
```
