import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import { loadArchitecture } from '../src/arch/format.ts'
import { addEnvironment, checkScript, createFromArchitecture } from '../src/arch/project.ts'
import { main } from '../src/cli.ts'
import { makeArch, tempDir, write } from './arch-fixture.ts'

process.env.STACKKIT_HOME = tempDir('home')
const cwd = tempDir('projects')
const read = (root: string, path: string) => readFileSync(join(root, path), 'utf8')
const nothing = async () => assert.fail('nothing should run')
const quiet = { tools: ['claude' as const], git: false, install: false }

test('a created project passes its own check.sh', async () => {
  const arch = loadArchitecture(makeArch({}, { 'files/cmd/{{ns}}/main.go': '// {{name}}\n' }))
  const root = await createFromArchitecture(cwd, arch, { name: 'key-store', ...quiet }, nothing)

  assert.match(read(root, 'AGENTS.md'), /Handlers call services/)
  assert.match(read(root, 'AGENTS.md'), /sh scripts\/check\.sh/)
  assert.equal(read(root, 'cmd/key_store/main.go'), '// key-store\n')
  assert.ok(existsSync(join(root, 'guides/stack/architecture.md')))
  assert.ok(existsSync(join(root, 'internal/domain/user.go')))
  assert.match(read(root, '.claude/stack.json'), /guides\/stack\/architecture\.md/)
  assert.match(read(root, '.github/workflows/ci.yml'), /check-architecture\.mjs/)
  assert.doesNotMatch(read(root, '.github/workflows/ci.yml'), /check\.sh/)
  const result = spawnSync('sh', ['scripts/check.sh'], { cwd: root, encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)

  write(root, 'internal/domain/bad.go', 'import "database/sql"\n')
  assert.notEqual(spawnSync('sh', ['scripts/check.sh'], { cwd: root }).status, 0)
})

test("the folder's own workflow and checker win, and TypeScript gets its skills", async () => {
  const arch = loadArchitecture(
    makeArch(
      { language: 'typescript' },
      { 'github/workflows/ci.yml': 'name: mine\n', 'files/scripts/check-architecture.mjs': '// mine\n' },
    ),
  )
  const root = await createFromArchitecture(cwd, arch, { name: 'own-parts', ...quiet }, nothing)
  assert.equal(read(root, '.github/workflows/ci.yml'), 'name: mine\n')
  assert.equal(read(root, 'scripts/check-architecture.mjs'), '// mine\n')
  assert.ok(existsSync(join(root, '.claude/skills/zod/SKILL.md')))
})

test('setup runs before the gate, and git hooks are switched on', async () => {
  const ran: string[] = []
  const arch = loadArchitecture(makeArch({ setup: [['node', '-e', '{{ns}}']] }))
  await createFromArchitecture(cwd, arch, { name: 'two-words', tools: ['claude'] }, async (_, argv) => {
    ran.push(argv.join(' '))
  })
  assert.deepEqual(ran, ['git init -q', 'git config core.hooksPath .githooks', 'node -e two_words', 'sh scripts/check.sh'])
})

test('a gate argument cannot break out of its quotes', () => {
  assert.ok(checkScript([['echo', "a'; rm -rf x; '"]]).includes(`'echo' 'a'\\''; rm -rf x; '\\'''`))
})

test('a missing tool or a used folder stops the run before anything is written', async () => {
  const arch = loadArchitecture(makeArch({ requires: ['no-such-tool-x'] }))
  await assert.rejects(
    createFromArchitecture(cwd, arch, { name: 'none-made', tools: ['claude'] }, async () => {}),
    /no-such-tool-x/,
  )
  assert.ok(!existsSync(join(cwd, 'none-made')))
  write(cwd, 'taken/x', 'x')
  await assert.rejects(createFromArchitecture(cwd, arch, { name: 'taken', ...quiet }, nothing), /not empty/)
})

test('adding the environment keeps existing files and copies no starter files', () => {
  const existing = tempDir('existing')
  write(existing, 'AGENTS.md', 'mine')
  const log = addEnvironment(existing, loadArchitecture(makeArch()), { tools: ['claude'] })
  assert.equal(read(existing, 'AGENTS.md'), 'mine')
  assert.ok(log.skipped.includes('AGENTS.md'))
  assert.ok(existsSync(join(existing, 'scripts/check.sh')))
  assert.ok(existsSync(join(existing, 'guides/stack/architecture.md')))
  assert.ok(!existsSync(join(existing, 'internal')))
})

test('--arch asks for trust, and --yes is not enough', async (t) => {
  t.mock.method(console, 'log', () => {})
  const dir = makeArch()
  const args = ['--arch', dir, '--name', 'from-cli', '--yes', '--no-install', '--no-git']
  await main(args, cwd)
  assert.equal(process.exitCode, 1)
  assert.ok(!existsSync(join(cwd, 'from-cli')))
  process.exitCode = 0
  await main([...args, '--trust'], cwd)
  assert.equal(process.exitCode, 0)
  assert.ok(existsSync(join(cwd, 'from-cli/AGENTS.md')))

  const existing = tempDir('existing')
  write(existing, 'main.go', 'package main\n')
  await main(['--setup-ai', '--arch', dir, '--yes'], existing)
  assert.equal(process.exitCode, 0)
  assert.ok(existsSync(join(existing, 'scripts/check.sh')))
})

for (const extra of [['--monorepo'], ['--auth'], ['--backend', 'nestjs'], ['--add', 'web'], ['--setup-project']]) {
  test(`--arch refuses ${extra.join(' ')}`, async (t) => {
    t.mock.method(console, 'log', () => {})
    await main(['--arch', makeArch(), '--yes', '--trust', ...extra], cwd)
    assert.equal(process.exitCode, 1)
    process.exitCode = 0
  })
}
