# Safety

C++ gives no memory safety. These rules stand in for it.

## Input is hostile

Anything from a file, a socket, another process or the command line:

1. Has a **size limit**, checked before anything is allocated.
2. Is parsed by one function that takes a `std::span<const std::byte>` or `std::string_view` and returns a value or an error.
3. Has a **fuzz target** in `tests/fuzz/`.
4. Is checked again at the point of use: a length or index from input is never trusted.

```cpp
constexpr std::size_t kMaxMessageBytes = 1U << 20U;

std::optional<Message> parse(std::span<const std::byte> bytes) {
    if (bytes.size() < kHeaderBytes || bytes.size() > kMaxMessageBytes) return std::nullopt;
    // read through bytes.subspan(...), never through a raw pointer and a length from the input
}
```

## Also

- Check integer arithmetic on sizes before it happens; convert between signed and unsigned on purpose.
- Use `.at()` or a checked index where the index comes from outside.
- No secret in the repository, in a log or in an error message. Use the operating system's key store for stored keys.
- Run other programs with an argument list, never a shell string. Normalise a path and check it stays inside its root.
- Risky decoding runs in a restricted process.
- Cryptography comes from a maintained library. Never write it.
- CI runs with warnings as errors and with sanitizers. A sanitizer report is a failure, not noise.
