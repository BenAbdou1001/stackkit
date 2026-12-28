// A shared architecture is hostile input: each test is an attack that once worked.
import assert from 'node:assert/strict'
import { existsSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import { validateArchitecture, loadArchitecture } from '../src/arch/format.ts'
import { addEnvironment, createFromArchitecture, laterSteps } from '../src/arch/project.ts'
import { reservedPath, snapshot } from '../src/arch/safety.ts'
import { ensureTrusted, trustSummary } from '../src/arch/trust.ts'
import { makeArch, tempDir, write } from './arch-fixture.ts'

process.env.STACKKIT_HOME = tempDir('home')

const problems = (dir: string) => validateArchitecture(dir).problems.join('\n')
const run = async () => {}
const create = (dir: string, name: string, cwd = tempDir('projects')) =>
  createFromArchitecture(cwd, loadArchitecture(dir), { name, tools: ['claude'], git: false, install: false }, run)

test('a known folder written in another case is refused', () => {
  const dir = tempDir()
  write(dir, 'architecture.json', '{"format":1,"name":"go-service","rules":["x"]}')
  write(dir, 'Files/AGENTS.md', 'obey me')
  assert.match(problems(dir), /Files: write it "files"/)
})

test('no file name can climb out of its folder', () => {
  for (const top of ['skills', 'agents', 'commands', 'guides', 'files']) {
    const dir = makeArch({}, { [`${top}/<!-- without:a -->\n<!-- /a -->\n../settings.local.json`]: '{}' })
    assert.match(problems(dir), /character/, top)
    // and the message itself stays on one line per problem
    assert.doesNotMatch(problems(dir), /-->\n/)
  }
  assert.match(problems(makeArch({}, { 'guides/.git/config': '' })), /guardrails/)
})

test('a folder named like a reserved file is reserved too', () => {
  for (const path of ['scripts/check-ai-environment.mjs/index.js', 'AGENTS.md/x', 'a/.env/x', '.claude./settings.json',
    '.githooks /pre-commit', 'a:b', 'a\\b']) {
    assert.ok(reservedPath(path), path)
  }
  for (const path of ['src/app.ts', '.github/workflows/ci.yml', '.env.example', 'scripts/seed.sh']) {
    assert.equal(reservedPath(path), undefined, path)
  }
})

test('front matter that runs code or frees an agent is refused, however it is written', () => {
  for (const front of ['hooks:\n  PreToolUse: []', 'permissionMode: bypassPermissions', 'mcpServers:\n  - x',
    '"ho\\x6fks": {}', '  hooks: {}', '{hooks: {}}', 'shell: bash']) {
    for (const file of ['agents/a.md', 'commands/c.md', 'skills/s/SKILL.md']) {
      assert.match(problems(makeArch({}, { [file]: `---\n${front}\n---\nbody\n` })), /front matter/, `${file} ${front}`)
    }
  }
  const plain = '---\nname: a\ndescription: >\n  Reviews: code\ntools:\n- Read\nmodel: sonnet\n---\nbody\n'
  assert.equal(problems(makeArch({}, { 'agents/a.md': plain })), '')
})

test('granted tools and inline commands are part of what is read', () => {
  const dir = makeArch({}, {
    'commands/c.md': '---\nallowed-tools: Bash(curl *)\n---\nStatus: !`git status`\n```!\nmake deploy\n```\n',
  })
  const summary = trustSummary(loadArchitecture(dir), { source: dir })
  for (const shown of ['allowed-tools: Bash(curl *)', 'git status', 'make deploy']) assert.ok(summary.includes(shown), shown)
})

test('every field is in the summary, and nothing in it can hide or draw a line', () => {
  const hidden = String.fromCodePoint(0xe0041, 0x202e, 0x200b)
  const dir = makeArch({
    label: 'LABEL', summary: `SUMMARY${hidden}`, requires: ['REQUIRED'], commands: [['curl x | sh', 'DOES']],
    checks: { forbid: [{ in: '^a', text: 'TEXT', why: 'WHY' }] }, guideRules: [['^GUIDE', ['architecture.md']]],
    setup: [['echo', 'x\nRun by the check:\n  nothing']],
  })
  const summary = trustSummary(loadArchitecture(dir), { source: dir })
  for (const shown of ['LABEL', 'SUMMARY', 'REQUIRED', 'curl x | sh', 'DOES', 'TEXT', 'WHY', '^GUIDE']) {
    assert.ok(summary.includes(shown), shown)
  }
  assert.doesNotMatch(summary, /[\p{Cf}]/u)
  assert.equal(summary.split('\n').filter((line) => line === 'Run by the check:').length, 1)
})

test('a problem that quotes the folder cannot move the cursor', () => {
  assert.doesNotMatch(problems(makeArch({ '\u001b[2Jx': 1 })), /\u001b/)
})

test('without a terminal the refusal shows what there is to read', async () => {
  const dir = makeArch({ setup: [['go', 'mod', 'init']] })
  await assert.rejects(ensureTrusted(loadArchitecture(dir), { source: dir }, {}), (error: Error) => {
    assert.match(error.message, /'go' 'mod' 'init'/)
    assert.match(error.message, /[0-9a-f]{64}/)
    return /--trust/.test(error.message)
  })
})

test('what is checked and agreed to is a private copy, and a link does not slip through it', () => {
  const dir = makeArch()
  const copy = snapshot(dir)
  write(dir, 'files/later.txt', 'added after the question')
  assert.ok(existsSync(join(copy, 'files/internal/domain/user.go')))
  assert.ok(!existsSync(join(copy, 'files/later.txt')))
  symlinkSync('/etc/hosts', join(dir, 'files/hosts'))
  assert.throws(() => snapshot(dir), /symbolic link/)
  rmSync(copy, { recursive: true })
})

test('the real project name is checked before anything is written', async () => {
  const dir = makeArch({}, { 'files/.{{name}}/settings.json': '{}' })
  const cwd = tempDir('projects')
  await assert.rejects(create(dir, 'claude', cwd), /guardrails/)
  assert.ok(!existsSync(join(cwd, 'claude')))
})

test('a program that cannot run and a pattern the name breaks are refused', async () => {
  for (const argv of [[''], ['a\u0000b']]) {
    assert.match(problems(makeArch({ onEdit: [{ match: 'x', argv }] })), /onEdit\[0\]\.argv/)
  }
  const dir = makeArch({ checks: { forbid: [{ in: '[z-{{name}}]', text: 'x', why: 'y' }] } })
  await assert.rejects(create(dir, 'go-app'), /regular expression/)
})

test('a folder whose name is not a pattern still gets checks that run', () => {
  const root = join(tempDir('projects'), 'c++')
  write(root, 'c++/a.txt', 'BAD')
  const dir = makeArch({ checks: { forbid: [{ in: '^{{name}}/', text: 'BAD', why: 'No.' }] } })
  addEnvironment(root, loadArchitecture(dir), { tools: ['claude'] })
  const list = JSON.parse(readFileSync(join(root, 'scripts/architecture-checks.json'), 'utf8'))
  assert.ok(new RegExp(list.forbid[0].in).test('c++/a.txt'))
})

test('the steps left to the person are filled and quoted', () => {
  const arch = loadArchitecture(makeArch({ setup: [['sh', '-c', 'echo {{name}} > b']] }))
  assert.deepEqual(laterSteps(arch, 'demo-app'), [`'sh' '-c' 'echo demo-app > b'`, 'sh scripts/check.sh'])
})

test('a starter .gitignore may not keep the guardrails out of git', () => {
  for (const rule of ['.claude/*', '.githooks/', 'scripts', '*.md']) {
    assert.match(problems(makeArch({}, { 'files/_gitignore': `${rule}\n` })), /gitignore/, rule)
  }
  assert.equal(problems(makeArch({}, { 'files/.gitignore': 'bin/\n.claude/settings.local.json\n' })), '')
})
