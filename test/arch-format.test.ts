import assert from 'node:assert/strict'
import { symlinkSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import { loadArchitecture, validateArchitecture } from '../src/arch/format.ts'
import { reservedPath, treeHash } from '../src/arch/safety.ts'
import { main } from '../src/cli.ts'
import { makeArch, tempDir, write } from './arch-fixture.ts'

const problemsOf = (dir: string) => validateArchitecture(dir).problems.join('\n')
const named = (problems: string, field: string) =>
  assert.ok(problems.split('\n').some((p) => p.startsWith(`${field}:`)), `${field}\n${problems}`)

test('a valid folder loads with defaults', () => {
  const arch = loadArchitecture(makeArch())
  assert.equal(arch.label, 'go-service')
  assert.equal(arch.summary, 'go-service')
  assert.deepEqual(arch.setup, [])
  assert.deepEqual(arch.skills, [])
})

test('every problem names its field', () => {
  const problems = problemsOf(
    makeArch({
      format: 2,
      name: 'cpp',
      rules: [],
      colour: 'red',
      gate: ['go test'],
      onEdit: [{ match: '(', argv: ['gofmt'] }],
      checks: { forbid: [{ in: '(', text: 'x', why: 'w' }], names: [{ in: '.', match: '[', why: 'w' }] },
      guideRules: [['[', ['architecture.md']]],
      skills: [{ source: '--upload-pack=x', name: '../x', commit: 'main', sha256: 'no' }],
    }),
  )
  for (const field of ['format', 'name', 'rules', 'colour', 'gate[0]', 'onEdit[0].match', 'checks.forbid[0].in',
    'checks.names[0].match', 'guideRules[0]', 'skills[0].source', 'skills[0].name', 'skills[0].commit',
    'skills[0].sha256']) {
    named(problems, field)
  }
})

test('a missing or broken architecture.json is one clear problem', () => {
  assert.match(problemsOf(tempDir()), /^architecture\.json: missing$/)
  const dir = tempDir()
  write(dir, 'architecture.json', '{ nope')
  assert.match(problemsOf(dir), /^architecture\.json: not valid JSON/)
  assert.throws(() => loadArchitecture(dir), /architecture\.json/)
})

for (const path of ['.claude/hooks/x.mjs', '.Claude/settings.json', '.claude/settingſ.json',
  '.claude/agents/spec-guardian.md', '.githooks/pre-commit', '.git/hooks/pre-commit', '.codex/hooks.json',
  '.opencode/plugins/x.js', '.mcp.json', 'opencode.json', 'AGENTS.md', 'sub/CLAUDE.md',
  'guides/general/quality-gates.md', 'scripts/check.sh', 'scripts/check-ai-environment.mjs', 'scripts/sync-ai.mjs',
  'scripts/architecture-checks.json', 'skills-lock.json', '.env', 'api/.env.local', '.github/copilot-instructions.md',
  '../outside']) {
  test(`${path} is refused`, () => assert.ok(reservedPath(path)))
}

test('ordinary starter files are allowed', () => {
  for (const path of ['.env.example', 'main.go', 'scripts/check-architecture.mjs', '.gitignore', '.github/workflows/ci.yml']) {
    assert.equal(reservedPath(path), undefined, path)
  }
})

test('a folder cannot bring what stackkit writes itself', () => {
  const problems = problemsOf(
    makeArch({}, {
      'files/.Claude/hooks/x.mjs': '',
      'files/_env': '',
      'github/copilot-instructions.md': '',
      'agents/spec-guardian.md': '',
      'skills/tdd/SKILL.md': '',
      'skills/review-pr/SKILL.md': '',
    }),
  )
  for (const field of ['files/.Claude/hooks/x.mjs', 'github/copilot-instructions.md', 'agents/spec-guardian.md',
    'skills/tdd', 'skills/review-pr']) {
    named(problems, field)
  }
})

test('a symbolic link anywhere is refused', () => {
  const dir = makeArch()
  symlinkSync('/etc/hosts', join(dir, 'files/hosts'))
  assert.match(problemsOf(dir), /files\/hosts: symbolic link/)
})

test('a git repository and .DS_Store do not matter at the root', () => {
  const dir = makeArch()
  const before = treeHash(dir)
  write(dir, '.git/HEAD', 'x')
  write(dir, '.DS_Store', 'x')
  assert.equal(treeHash(dir), before)
  assert.deepEqual(validateArchitecture(dir).problems, [])
  write(dir, 'guides/architecture.md', 'changed')
  assert.notEqual(treeHash(dir), before)
})

test('--check-architecture reports and fails, or passes', async (t) => {
  const lines: string[] = []
  t.mock.method(console, 'error', (line: string) => lines.push(line))
  t.mock.method(console, 'log', (line: string) => lines.push(line))
  await main(['--check-architecture', makeArch({ rules: [] })])
  assert.equal(process.exitCode, 1)
  process.exitCode = 0
  await main(['--check-architecture', makeArch()])
  assert.equal(process.exitCode, 0)
  assert.match(lines.join('\n'), /rules: add at least one rule[\s\S]*go-service is valid/)
})
