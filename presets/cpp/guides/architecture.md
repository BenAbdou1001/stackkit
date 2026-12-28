# C++ architecture

One repository, one modular program family. Libraries in `libs/`, programs in `apps/`. A program is a thin shell; logic lives
in libraries so it can be tested without a window or a network. No microservices or message broker until the owner asks.

## Shape

```text
CMakeLists.txt      options and add_subdirectory only
CMakePresets.json   debug, release, sanitize; macOS, Linux, Windows
vcpkg.json          dependencies, pinned baseline
cmake/              CompilerWarnings, Sanitizers, StaticAnalysis, ModuleDependencies
libs/<name>/        include/{{ns}}/<name>/ (public), src/ (private), tests/ (unit)
apps/<name>/        src/, resources/
tests/              across libraries: integration, simulation, golden, fuzz, compat, perf, faults, data
tools/              developer scripts
third_party/        only what vcpkg cannot provide; normally empty
experiments/        throwaway prototypes, not in the build
```

Create a folder when it has a file, not before.

## Which code goes where

| Code | Place | Outside dependencies |
| --- | --- | --- |
| Domain model and rules | `libs/core` | standard library only |
| Message or file formats | its own library | the serialiser |
| Database | a storage library | the database driver |
| Network | a net library | the transport and crypto libraries |
| Operating system calls | `libs/platform` | the operating system |
| Orchestration of the above | a service library | none of its own |
| Arguments, configuration, wiring, UI | `apps/<name>` | anything |

## Dependencies point one way

- Arrows never point back. If two libraries need each other, the shared part moves down into a third.
- Every allowed arrow is one line of `cmake/ModuleDependencies.cmake`. Configure and the architecture checker fail on any other.
- A lower library that needs something from a higher one declares an interface and lets the program plug it in
  ([interfaces](interfaces-and-persistence.md)).
- A library links its dependencies `PRIVATE`. Use `PUBLIC` only when its public headers name the other library's types.

## Programs are thin

`main` reads configuration, builds the objects, wires them and runs. A rule in `main` is in the wrong place.

```cpp
int main() {
    {{ns}}::storage::SqliteOrders orders{"orders.db"};   // implementation
    {{ns}}::core::OrderService service{orders};          // rules, given the interface
    return {{ns}}::cli::run(service);
}
```

## Patterns, when the problem matches

- **Changes as commands.** Each change is a value with a permanent ID. One place orders them; this gives undo, sync and audit.
- **Deterministic core.** No screen, network, disk or clock inside it; time and randomness are arguments. No floating point
  where results must match across machines.
- **Untrusted decoding in a separate process**, with less access than the program that asked.
- **A GUI toolkit stays in the programs** (and a rendering library if there is one). Libraries below it never include it.
  Qt 6 on macOS adds an unquoted `-idirafter` flag that breaks paths with spaces:

```cmake
if(APPLE AND TARGET Qt6::Platform)
    set_property(TARGET Qt6::Platform PROPERTY INTERFACE_COMPILE_OPTIONS
        "$<$<COMPILE_LANGUAGE:CXX,OBJCXX>:SHELL:-idirafter \"${QT6_INSTALL_PREFIX}/include\">")
endif()
```
