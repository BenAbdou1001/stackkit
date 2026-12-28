# Code style

`.clang-format` decides layout and `.clang-tidy` decides the rest. Do not argue with them in code.

## Names

| Thing | Style | Example |
| --- | --- | --- |
| Folders and files | snake_case | `order_store.hpp` |
| Types | PascalCase | `OrderStore` |
| Functions and variables | camelCase | `placeOrder` |
| Private members | camelCase with a trailing `_` | `store_` |
| Constants | `k` + PascalCase | `kMaxMessageBytes` |
| Namespaces | `{{ns}}::<library>` | `{{ns}}::storage` |
| CMake targets | `{{ns}}_<library>` | `{{ns}}_storage` |
| Test files | `<subject>_test.cpp` | `order_store_test.cpp` |

## Files

- One main type per header and source pair, named after it.
- `#pragma once`. No `using namespace` in a header.
- A public header includes what it uses and nothing more; forward-declare where a reference is enough.
- Public headers are included with their prefix: `#include <{{ns}}/core/order_store.hpp>`. Headers under `src/` are private.
- Include order, blank line between groups: the file's own header, our libraries, third party, standard library.
- Helpers used by one file go in an anonymous namespace.

## Functions

- One job, short enough to read at once. Early return over nested `if`.
- Return values, not output parameters. More than about four parameters means a `struct`.
- A comment says why. The code says what. No commented-out code.

## Modern C++20

Ranges and algorithms over index loops when clearer, `auto` when the type is obvious from the line, structured bindings,
`std::chrono` for time, `std::filesystem` for paths, `constexpr` for what is known at compile time.
