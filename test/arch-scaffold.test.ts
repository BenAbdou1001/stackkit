import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import { validateArchitecture } from '../src/arch/format.ts'
import { newArchitecture, savedArchitectures } from '../src/arch/scaffold.ts'
import { main } from '../src/cli.ts'
import { tempDir } from './arch-fixture.ts'

process.env.STACKKIT_HOME = tempDir('home')

test('a new architecture is a skeleton with a drafting skill, and only its rules are missing', () => {
  assert.deepEqual(savedArchitectures(), [])
  const dir = newArchitecture('go-service')
  assert.equal(dir, join(process.env.STACKKIT_HOME!, 'architectures/go-service'))
  assert.equal(JSON.parse(readFileSync(join(dir, 'architecture.json'), 'utf8')).name, 'go-service')
  for (const file of ['README.md', 'notes.md', 'AGENTS.md', '.claude/skills/draft-architecture/SKILL.md']) {
    assert.ok(existsSync(join(dir, file)), file)
  }
  assert.match(readFileSync(join(dir, 'README.md'), 'utf8'), /"format": 1/)
  assert.deepEqual(validateArchitecture(dir).problems, ['rules: add at least one rule'])
  assert.deepEqual(savedArchitectures(), ['go-service'])
})

test('an existing folder and a name that cannot be used are refused', () => {
  assert.throws(() => newArchitecture('go-service'), /exists/)
  assert.throws(() => newArchitecture('cpp'), /cpp/)
  assert.throws(() => newArchitecture('../x'), /lowercase/)
})

test('--new-architecture says where the folder is', async (t) => {
  const lines: string[] = []
  t.mock.method(console, 'log', (line: string) => lines.push(line))
  await main(['--new-architecture', 'rust-api'])
  assert.ok(!process.exitCode)
  assert.match(lines.join('\n'), /architectures\/rust-api/)
  assert.match(lines.join('\n'), /--check-architecture rust-api/)
})
