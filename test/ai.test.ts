import { realName } from '../src/files.ts'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'

import { vendoredSkills, writeAi } from '../src/ai.ts'
import { planParts, PRESETS } from '../src/answers.ts'
import type { PresetId } from '../src/answers.ts'
import { detect } from '../src/detect.ts'
import { walk } from '../src/files.ts'
import { hasPreset, loadPreset, presetLayers, ROOT } from '../src/presets.ts'

// names that must never reach a generated project: a regular expression in an untracked file
const namesFile = new URL('./private-names.txt', import.meta.url)
const PRIVATE = existsSync(namesFile) ? new RegExp(readFileSync(namesFile, 'utf8').trim(), 'i') : undefined

const temp: string[] = []
const folder = () => {
  const dir = mkdtempSync(join(tmpdir(), 'stackkit-'))
  temp.push(dir)
  return dir
}
after(() => temp.forEach((dir) => rmSync(dir, { recursive: true, force: true })))

const options = { name: 'shop', monorepo: false, auth: false, tools: ['claude', 'opencode', 'cursor', 'codex'] as const }
const parts = planParts({ name: 'shop', monorepo: false, presets: ['api-nestjs'], auth: false, tools: [] })
const generate = (dir: string) => writeAi(dir, parts.map((p) => ({ ...p, dir: '.' })), { ...options, tools: [...options.tools] })
const node = (dir: string, ...args: string[]) => spawnSync('node', args, { cwd: dir, encoding: 'utf8' })

test('.claude has the full structure and every tool gets the same skills', () => {
  const dir = folder()
  generate(dir)
  for (const entry of ['agents', 'commands', 'hooks', 'skills', 'worktrees', 'context.md', 'settings.json', 'settings.local.json']) {
    assert.ok(existsSync(join(dir, '.claude', entry)), entry)
  }
  const skills = walk(join(dir, '.claude/skills'))
  for (const other of ['.opencode/skills', '.cursor/skills', '.agents/skills']) {
    assert.deepEqual(walk(join(dir, other)), skills, other)
  }
  assert.match(readFileSync(join(dir, '.gitignore'), 'utf8'), /\.claude\/worktrees\/\n\.claude\/settings\.local\.json/)
})

test('check:ai passes, then fails once a mirrored file is edited by hand', () => {
  const dir = folder()
  generate(dir)
  const clean = node(dir, 'scripts/check-ai-environment.mjs')
  assert.equal(clean.status, 0, clean.stdout + clean.stderr)
  appendFileSync(join(dir, '.opencode/commands/check.md'), 'drift\n')
  assert.equal(node(dir, 'scripts/check-ai-environment.mjs').status, 1)
})

test('the edit guard blocks a protected file and allows a source file', () => {
  const dir = folder()
  generate(dir)
  const guard = (file: string) =>
    spawnSync('node', ['.claude/hooks/guard.mjs'], {
      cwd: dir,
      input: JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: join(dir, file) } }),
      encoding: 'utf8',
    })
  assert.equal(guard('pnpm-lock.yaml').status, 2)
  assert.equal(guard('src/main.ts').status, 0)
})

test('the post-edit hook runs both PATH commands and app binaries', () => {
  const dir = folder()
  generate(dir)
  const path = join(dir, '.claude/stack.json')
  const stack = JSON.parse(readFileSync(path, 'utf8'))
  stack.apps[0].onEdit = [{ match: 'a\\.txt$', argv: ['cp', '{file}', 'copied.txt'] }]
  writeFileSync(path, JSON.stringify(stack))
  writeFileSync(join(dir, 'a.txt'), 'x')
  rmSync(join(dir, 'scripts/check-architecture.mjs'), { force: true })
  const input = JSON.stringify({ tool_input: { file_path: join(dir, 'a.txt') } })
  spawnSync('node', ['.claude/hooks/arch-check.mjs'], { cwd: dir, input, env: { ...process.env, CLAUDE_PROJECT_DIR: dir } })
  assert.ok(existsSync(join(dir, 'copied.txt')))
})

test('existing files are kept and listed, also in the other tool folders', () => {
  const dir = folder()
  mkdirSync(join(dir, '.cursor/commands'), { recursive: true })
  writeFileSync(join(dir, 'AGENTS.md'), 'mine\n')
  writeFileSync(join(dir, '.cursor/commands/check.md'), 'mine\n')
  const log = generate(dir)
  assert.equal(readFileSync(join(dir, 'AGENTS.md'), 'utf8'), 'mine\n')
  assert.equal(readFileSync(join(dir, '.cursor/commands/check.md'), 'utf8'), 'mine\n')
  assert.ok(log.skipped.includes('AGENTS.md'))
  assert.ok(log.skipped.includes('.cursor/commands/check.md'))
})

test('a .gitignore that hides AI tool folders does not keep them out of git', () => {
  const dir = folder()
  writeFileSync(join(dir, '.gitignore'), '/.codex\n/.cursor/\n')
  generate(dir)
  spawnSync('git', ['init', '-q'], { cwd: dir })
  const ignored = (file: string) => spawnSync('git', ['check-ignore', '-q', file], { cwd: dir }).status === 0
  assert.equal(ignored('.cursor/rules/agents.mdc'), false)
  assert.equal(ignored('.codex/hooks.json'), false)
  assert.equal(ignored('.claude/settings.local.json'), true)
})

test('only dot files lose their underscore, never route folders or layouts', () => {
  assert.equal(realName('_gitignore'), '.gitignore')
  assert.equal(realName('a/_prettierrc'), 'a/.prettierrc')
  assert.equal(realName('src/routes/_auth/login.tsx'), 'src/routes/_auth/login.tsx')
  assert.equal(realName('app/_layout.tsx'), 'app/_layout.tsx')
})

test('no source-project name reaches a generated project', () => {
  const dir = folder()
  generate(dir)
  const leaks = walk(dir).filter((f) => PRIVATE?.test(readFileSync(join(dir, f), 'utf8')))
  assert.deepEqual(leaks, [])
})

test('every skill a preset asks for is vendored', () => {
  for (const id of (Object.keys(PRESETS) as PresetId[]).filter(hasPreset)) {
    for (const skill of vendoredSkills(planParts({ name: 'x1', monorepo: false, presets: [id], auth: false, tools: [] }), true)) {
      assert.ok(existsSync(join(ROOT, 'ai/skills', skill, 'SKILL.md')), skill)
    }
  }
})

test('detect finds stacks in the root and under apps/', () => {
  const dir = folder()
  mkdirSync(join(dir, 'apps/api'), { recursive: true })
  writeFileSync(join(dir, 'apps/api/package.json'), '{"dependencies":{"@nestjs/core":"12.0.0"}}')
  assert.deepEqual(detect(dir).map((p) => [p.preset, p.dir]), [['api-nestjs', 'apps/api']])
})

test('every guide a preset names exists, and the guides link to nothing missing', () => {
  const shared = ['ai-workflow.md', 'contracts.md']
  for (const preset of Object.keys(PRESETS) as PresetId[]) {
    const names = presetLayers(preset).flatMap((dir) => [dir, join(dir, 'auth')])
      .flatMap((dir) => walk(join(dir, 'guides')))
      .concat(shared)
    for (const [, list] of loadPreset(preset).guideRules) {
      for (const guide of list) assert.ok(names.includes(guide), `${preset}: ${guide}`)
    }
    for (const auth of [false, true]) {
      for (const monorepo of [false, true]) {
        const dir = folder()
        const all = planParts({ name: 'shop', monorepo, presets: [preset], auth, tools: [] })
        writeAi(dir, all.map((p) => ({ ...p, dir: monorepo ? p.dir : '.' })), { ...options, monorepo, auth, tools: [...options.tools] })
        const result = node(dir, 'scripts/check-ai-environment.mjs')
        assert.equal(result.status, 0, `${preset} auth=${auth} monorepo=${monorepo}\n${result.stderr}`)
        const leaks = walk(join(dir, 'guides')).filter((f) => PRIVATE?.test(readFileSync(join(dir, 'guides', f), 'utf8')))
        assert.deepEqual(leaks, [], preset)
        const markers = walk(join(dir, 'guides')).filter((f) => readFileSync(join(dir, 'guides', f), 'utf8').includes('<!-- with'))
        assert.deepEqual(markers, [], preset)
      }
    }
  }
})

test('every tool has the issue commands, and they know four trackers', () => {
  const dir = folder()
  generate(dir)
  for (const name of ['implement-issue', 'review-pr']) {
    for (const tool of ['.claude', '.opencode', '.cursor']) {
      const command = readFileSync(join(dir, tool, 'commands', `${name}.md`), 'utf8')
      assert.match(command, new RegExp(`\`${name}\` skill.*\\$ARGUMENTS`), `${tool} ${name}`)
    }
    const skill = readFileSync(join(dir, '.claude/skills', name, 'SKILL.md'), 'utf8')
    assert.match(skill, /GitHub, Linear, Jira or ClickUp/, name)
    assert.match(skill, /guides\/general\/issues\.md#tracker/, name)
  }
  const tracker = readFileSync(join(dir, 'guides/general/issues.md'), 'utf8').split('## Tracker')[1]!
  for (const host of ['github.com', 'linear.app', 'atlassian.net', 'app.clickup.com']) assert.ok(tracker.includes(host), host)
  assert.equal(node(dir, 'scripts/check-ai-environment.mjs').status, 0)
})
