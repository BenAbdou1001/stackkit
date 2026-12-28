// Creates a library or a program and registers it. Run: node scripts/new-module.mjs <lib|app> <name> [libraries it uses]
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const [kind, name, ...uses] = process.argv.slice(2)
const fail = (message) => {
  console.error(message)
  process.exit(1)
}
if (!['lib', 'app'].includes(kind) || !/^[a-z][a-z0-9_]*$/.test(name ?? '')) {
  fail('Usage: node scripts/new-module.mjs <lib|app> <snake_case name> [libraries it uses]')
}
const list = 'cmake/ModuleDependencies.cmake'
const project = /^\s*(\w+)_allow\(\w/m.exec(readFileSync(list, 'utf8'))?.[1]
if (!project) fail(`${list}: no <project>_allow line to copy the project name from`)
const dir = `${kind}s/${name}`
if (existsSync(dir)) fail(`${dir} already exists`)
if (existsSync(`libs/${name}`) || existsSync(`apps/${name}`)) fail(`${project}_${name} is already a target`)
const unknown = uses.find((lib) => !existsSync(`libs/${lib}`))
if (unknown) fail(`There is no library libs/${unknown}`)

const target = `${project}_${name}`
const link = [...uses.map((lib) => `${project}_${lib}`), `${project}_options`].join(' ')
const put = (path, content) => {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
}

if (kind === 'lib') {
  put(
    `${dir}/CMakeLists.txt`,
    `add_library(${target} STATIC src/${name}.cpp)
target_include_directories(${target} PUBLIC include)
target_link_libraries(${target} PRIVATE ${link})
${project}_analyse(${target})
`,
  )
  put(
    `${dir}/include/${project}/${name}/${name}.hpp`,
    `#pragma once

#include <string_view>

namespace ${project}::${name} {

[[nodiscard]] std::string_view name() noexcept;

} // namespace ${project}::${name}
`,
  )
  put(
    `${dir}/src/${name}.cpp`,
    `#include <${project}/${name}/${name}.hpp>

namespace ${project}::${name} {

std::string_view name() noexcept {
    return "${name}";
}

} // namespace ${project}::${name}
`,
  )
  put(
    `${dir}/tests/CMakeLists.txt`,
    `add_executable(${target}_tests ${name}_test.cpp)
target_link_libraries(${target}_tests PRIVATE ${target} ${project}_options Catch2::Catch2WithMain)
catch_discover_tests(${target}_tests)
`,
  )
  put(
    `${dir}/tests/${name}_test.cpp`,
    `#include <catch2/catch_test_macros.hpp>

#include <${project}/${name}/${name}.hpp>

TEST_CASE("${name} has a name") {
    REQUIRE(${project}::${name}::name() == "${name}");
}
`,
  )
} else {
  put(
    `${dir}/CMakeLists.txt`,
    `add_executable(${target} src/main.cpp)
target_link_libraries(${target} PRIVATE ${link})
${project}_analyse(${target})
`,
  )
  put(`${dir}/src/main.cpp`, 'int main() {\n    return 0;\n}\n')
}

// libraries are added before programs, tests inside the BUILD_TESTING block
const root = readFileSync('CMakeLists.txt', 'utf8').split('\n')
const after = (pattern, line) => {
  const at = root.findLastIndex((l) => pattern.test(l))
  if (at < 0) fail(`CMakeLists.txt: add "${line.trim()}" by hand, no line like it was found`)
  root.splice(at + 1, 0, line)
}
if (kind === 'lib') {
  after(/^add_subdirectory\(libs\//, `add_subdirectory(${dir})`)
  after(/^\s+add_subdirectory\(libs\/.*\/tests\)/, `    add_subdirectory(${dir}/tests)`)
} else {
  after(/^add_subdirectory\((apps|libs)\//, `add_subdirectory(${dir})`)
}
writeFileSync('CMakeLists.txt', root.join('\n'))
appendFileSync(list, `${project}_allow(${[target, ...uses.map((lib) => `${project}_${lib}`)].join(' ')})\n`)
console.log(`Created ${dir}. A program or library that should use it needs it in its CMakeLists.txt and in ${list}.`)
