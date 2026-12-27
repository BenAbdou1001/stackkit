import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'

import { addApp, readMonorepo } from '../src/add.ts'
import type { Answers, PresetId } from '../src/answers.ts'
import { createProject } from '../src/create.ts'
import type { Run } from '../src/run.ts'

const cwd = mkdtempSync(join(tmpdir(), 'stackkit-addtest-'))
after(() => rmSync(cwd, { recursive: true, force: true }))

// stands in for the official generators: the folder and a package.json
const run: Run = async (_, argv, dir) => {
  const app = ['api', 'web', 'mobile'].find((kind) => argv.includes(kind)) ?? argv.join(' ').match(/(api|web|mobile)/)![1]!
  mkdirSync(join(dir, app), { recursive: true })
  writeFileSync(join(dir, app, 'package.json'), '{"name":"x","type":"module"}')
}

const answers = (name: string, preset: PresetId, over: Partial<Answers> = {}): Answers => ({
  name,
  monorepo: true,
  presets: [preset],
  auth: false,
  tools: ['claude', 'opencode'],
  apiPort: 4600,
  webPort: 3600,
  database: 'shop_db',
  git: false,
  install: false,
  libs: ['table'],
  ...over,
})
const read = (root: string, path: string) => readFileSync(join(root, path), 'utf8')

test('a backend added to a web monorepo is known to the whole AI environment', async () => {
  const [root] = await createProject(cwd, answers('shop', 'web-tanstack-start'), run)
  const repo = readMonorepo(root!)
  assert.deepEqual(repo.parts.map((p) => p.dir), ['apps/web'])
  assert.equal(repo.webPort, 3600)

  const kept = await addApp(repo, answers('shop', 'api-nestjs', { auth: true, libs: [] }), run)

  assert.deepEqual(kept, [])
  assert.match(read(root!, 'apps/api/package.json'), /@shop\/contracts/)
  assert.match(read(root!, 'AGENTS.md'), /`apps\/api`: NestJS.*port 4600/)
  assert.deepEqual(JSON.parse(read(root!, '.claude/stack.json')).apps.map((a: { dir: string }) => a.dir), ['apps/api', 'apps/web'])
  assert.match(read(root!, 'packages/contracts/src/index.ts'), /auth\.js/)
  assert.ok(existsSync(join(root!, 'guides/backend')))
  const checked = spawnSync('node', ['scripts/check-ai-environment.mjs'], { cwd: root, encoding: 'utf8' })
  assert.equal(checked.status, 0, checked.stdout + checked.stderr)

  const after = readMonorepo(root!)
  assert.deepEqual([after.apiPort, after.database, after.auth], [4600, 'shop_db', true])
  assert.deepEqual(await addApp(after, answers('shop', 'mobile-expo', { auth: true, libs: ['zustand'] }), run), [])
  assert.match(read(root!, 'AGENTS.md'), /apps\/mobile/)
})

test('a file the person changed is kept, and the hooks still learn the new app', async () => {
  const [root] = await createProject(cwd, answers('mine', 'api-nestjs', { libs: [] }), run)
  appendFileSync(join(root!, 'AGENTS.md'), '\nMy own rule.\n')
  const stack = JSON.parse(read(root!, '.claude/stack.json'))
  writeFileSync(join(root!, '.claude/stack.json'), JSON.stringify({ ...stack, deny: ['mine'] }))

  const kept = await addApp(readMonorepo(root!), answers('mine', 'web-vite-react', { libs: [] }), run)

  assert.deepEqual(kept, ['AGENTS.md'])
  assert.match(read(root!, 'AGENTS.md'), /My own rule/)
  const merged = JSON.parse(read(root!, '.claude/stack.json'))
  assert.deepEqual(merged.deny, ['mine'])
  assert.equal(merged.apps.length, 2)
  assert.match(read(root!, 'apps/web/src/shared/lib/env.ts'), /localhost:4600/)
  await assert.rejects(addApp(readMonorepo(root!), answers('mine', 'web-vite-react'), run), /apps\/web exists/)
})

test('--add needs a monorepo', () => {
  assert.throws(() => readMonorepo(cwd), /Not a pnpm monorepo/)
})
