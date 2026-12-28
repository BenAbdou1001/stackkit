# Modules and CMake

## Add a library or a program

Use the generator, never copy folders by hand:

```bash
node scripts/new-module.mjs lib storage core      # libs/storage, may use core
node scripts/new-module.mjs app server core       # apps/server, may use core
```

It writes the files, adds the `add_subdirectory` lines and adds the line in `cmake/ModuleDependencies.cmake`.

## Rules

1. Each library and program has its own `CMakeLists.txt` and one named target, such as `{{ns}}_core`.
2. List source files explicitly. No `file(GLOB)`: a new file must show up in review.
3. `{{ns}}_options` holds the C++ standard, warnings and sanitizers. Every target links it `PRIVATE`.
4. Target commands only: `target_link_libraries`, `target_include_directories`, `target_compile_definitions`. Never the
   directory-wide `include_directories`, `add_definitions` or `CMAKE_CXX_FLAGS`.
5. A library's `CMakeLists.txt` never adds a program or test that depends on it. The root file adds tests.
6. Static analysis is set per target (`{{ns}}_analyse`), so third-party code is not analysed.
7. Build outside the source tree, through the presets.
8. An application installs and exports no public library package.

## A library

```cmake
add_library({{ns}}_storage STATIC src/sqlite_orders.cpp)
target_include_directories({{ns}}_storage PUBLIC include)
target_link_libraries({{ns}}_storage PUBLIC {{ns}}_core PRIVATE unofficial::sqlite3::sqlite3 {{ns}}_options)
{{ns}}_analyse({{ns}}_storage)
```

## Dependencies from vcpkg

- A new dependency needs the owner. Add it to `vcpkg.json`, then `find_package` it in the file that uses it.
- `builtin-baseline` pins every version. Move it on purpose, in its own change.
- Nothing is vendored into `third_party/` while vcpkg provides it.

## Presets

```bash
cmake --preset mac-debug && cmake --build --preset mac-debug && ctest --preset mac-debug
```

`linux-*` and `win-*` work the same. `*-sanitize` turns on the sanitizers. `-D{{NS}}_WERROR=ON` in CI,
`-D{{NS}}_CLANG_TIDY=ON` for analysis. Personal presets go in `CMakeUserPresets.json`, which is not committed.
