import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'

import type { Answers } from '../src/answers.ts'
import { createProject } from '../src/create.ts'
import { detect } from '../src/detect.ts'
import { draftFrom, parseFlags } from '../src/flags.ts'
import { finalize } from '../src/questions.ts'

const cwd = mkdtempSync(join(tmpdir(), 'stackkit-cpp-'))
after(() => rmSync(cwd, { recursive: true, force: true }))

const node = (...args: string[]) => spawnSync('node', args, { cwd: join(cwd, 'key-store'), encoding: 'utf8' })
const read = (path: string) => readFileSync(join(cwd, 'key-store', path), 'utf8')

const flags = parseFlags(['--setup-cpp', '--name', 'key-store', '--no-install', '--no-git']).values
const answers: Answers = finalize(draftFrom(flags, 'native'), { cwd, only: 'native' })

test('a C++ project is written, named and checked without any C++ tool', async () => {
  assert.equal(answers.monorepo, false)
  assert.deepEqual(answers.presets, ['cpp'])
  await createProject(cwd, answers, async () => assert.fail('nothing should run'))

  assert.match(read('libs/core/include/key_store/core/core.hpp'), /namespace key_store::core/)
  assert.match(read('CMakeLists.txt'), /option\(KEY_STORE_WERROR/)
  assert.match(read('vcpkg.json'), /"name": "key-store"/)
  assert.match(read('AGENTS.md'), /sh scripts\/check\.sh/)
  assert.match(read('.github/workflows/ci.yml'), /ctest --preset/)
  assert.ok(existsSync(join(cwd, 'key-store/.clang-format')))
  assert.ok(existsSync(join(cwd, 'key-store/.claude/skills/cpp-pro/SKILL.md')))
  assert.ok(!existsSync(join(cwd, 'key-store/package.json')))
  assert.deepEqual(detect(join(cwd, 'key-store')).map((p) => p.preset), ['cpp'])
  for (const script of ['check-architecture.mjs', 'check-ai-environment.mjs']) {
    const result = node(`scripts/${script}`)
    assert.equal(result.status, 0, result.stderr)
  }
})

test('the module generator registers what it creates, and the checker stops a forbidden include', () => {
  for (const args of [['lib', 'storage', 'core'], ['app', 'server', 'storage']]) {
    const result = node('scripts/new-module.mjs', ...args)
    assert.equal(result.status, 0, result.stderr)
  }
  assert.match(read('CMakeLists.txt'), /add_subdirectory\(libs\/storage\)\nadd_subdirectory\(apps\/cli\)/)
  assert.match(read('CMakeLists.txt'), / {4}add_subdirectory\(libs\/storage\/tests\)/)
  assert.match(read('cmake/ModuleDependencies.cmake'), /key_store_allow\(key_store_server key_store_storage\)/)
  assert.equal(node('scripts/check-architecture.mjs').status, 0)
  assert.equal(node('scripts/new-module.mjs', 'app', 'storage').status, 1)

  appendFileSync(join(cwd, 'key-store/libs/core/src/core.cpp'), '#include <key_store/storage/storage.hpp>\n#include <sqlite3.h>\n')
  writeFileSync(join(cwd, 'key-store/libs/storage/src/BadName.cpp'), '#ifdef _WIN32\n#endif\n')
  const result = node('scripts/check-architecture.mjs')
  assert.equal(result.status, 1)
  for (const expected of [/core may not use storage/, /standard library only/, /snake_case/, /libs\/platform/]) {
    assert.match(result.stderr, expected)
  }
})

test('a project without pnpm still gets its git hooks, and the first commit passes them', async () => {
  const who = { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.com' }
  const git = (...args: string[]) => spawnSync('git', args, { cwd: join(cwd, 'with-hooks'), encoding: 'utf8' }).stdout.trim()
  await createProject(cwd, { ...answers, name: 'with-hooks', git: true, commit: true }, async (label, [command, ...args], at) => {
    const result = spawnSync(command!, args, { cwd: at, encoding: 'utf8', env: { ...process.env, ...who } })
    assert.equal(result.status, 0, `${label}: ${result.stderr}`)
  })
  assert.equal(git('config', 'core.hooksPath'), '.githooks')
  assert.equal(git('log', '--format=%s'), 'chore: initial commit')
})
