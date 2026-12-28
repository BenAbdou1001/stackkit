import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { DEFAULT_CHECKS, tempDir, write } from './arch-fixture.ts'

const checker = fileURLToPath(new URL('../arch/check-architecture.mjs', import.meta.url))

function project(checks: object) {
  const root = tempDir('project')
  cpSync(checker, join(root, 'scripts/check-architecture.mjs'), { recursive: true })
  write(root, 'scripts/architecture-checks.json', JSON.stringify(checks))
  const check = (...args: string[]) =>
    spawnSync('node', ['scripts/check-architecture.mjs', ...args], { cwd: root, encoding: 'utf8' })
  return { root, check }
}

test('a forbidden text and a wrong file name fail, and only in the project code', () => {
  const { root, check } = project(DEFAULT_CHECKS)
  write(root, 'internal/domain/user.go', 'package domain\n')
  assert.equal(check().stdout.trim(), 'architecture check passed')
  assert.equal(check('--quiet').stdout, '')

  write(root, 'internal/domain/BadName.go', 'import "database/sql"\n')
  write(root, 'guides/stack/architecture.md', '"database/sql"')
  write(root, 'node_modules/x/internal/domain/A.go', '"database/sql"')
  const result = check()
  assert.equal(result.status, 1)
  assert.match(result.stderr, /internal\/domain\/BadName\.go: The domain does not know the database\./)
  assert.match(result.stderr, /internal\/domain\/BadName\.go: File names are snake_case\./)
  assert.doesNotMatch(result.stderr, /guides|node_modules/)
})

test('a rule over everything leaves guides, tool folders and its own list alone', () => {
  const { root, check } = project({ forbid: [{ in: '.', text: 'leftpad', why: 'No leftpad.' }], names: [] })
  write(root, 'guides/a.md', 'leftpad')
  write(root, '.claude/x.md', 'leftpad')
  write(root, 'vendor/x.txt', 'leftpad')
  assert.equal(check().status, 0, check().stderr)
  write(root, 'main.go', 'leftpad')
  assert.match(check().stderr, /^main\.go: No leftpad\.$/m)
})

test('only the top guides folder is left out: a folder of that name deeper down is code', () => {
  const { root, check } = project({ forbid: [{ in: '.', text: 'BAD', why: 'No.' }] })
  write(root, 'src/guides/a.go', 'BAD')
  assert.equal(check().status, 1)
})
