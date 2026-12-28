import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import { loadArchitecture } from '../src/arch/format.ts'
import { resolveArchitecture } from '../src/arch/source.ts'
import { main } from '../src/cli.ts'
import { makeArch, tempDir, write } from './arch-fixture.ts'
import { commit } from './arch-git.ts'

process.env.STACKKIT_HOME = tempDir('home')
const cwd = tempDir('work')
const repo = makeArch()
const head = commit(repo)

test('a git URL is cloned, with its commit, and followed when it moves', () => {
  const first = resolveArchitecture(`file://${repo}`, cwd)
  assert.equal(first.commit, head)
  // no .git stays behind: its config would hold a token of the address
  assert.ok(!existsSync(join(first.dir, '.git')))
  assert.equal(first.source, `file://${repo}`)
  assert.equal(loadArchitecture(first.dir).name, 'go-service')

  const moved = commit(repo, { 'guides/architecture.md': '# Changed\n' })
  const second = resolveArchitecture(`file://${repo}`, cwd)
  assert.equal(second.commit, moved)
  assert.equal(readFileSync(join(second.dir, 'guides/architecture.md'), 'utf8'), '# Changed\n')
})

test('only the known kinds of URL are cloned, and a failure shows why', () => {
  assert.throws(() => resolveArchitecture('ext::sh -c id', cwd), /not found/)
  assert.throws(() => resolveArchitecture('nope', cwd), /nope/)
  assert.throws(() => resolveArchitecture(`file://${repo}-gone`, cwd), /Could not clone/)
})

test('a saved name wins over a folder of the same name, and a path does not', () => {
  write(process.env.STACKKIT_HOME!, 'architectures/mine/x', '')
  write(cwd, 'mine/x', '')
  assert.ok(resolveArchitecture('mine', cwd).dir.startsWith(process.env.STACKKIT_HOME!))
  assert.equal(resolveArchitecture('./mine', cwd).source, join(cwd, 'mine'))
})

test('--arch takes a URL, and --arch-skills does not', async (t) => {
  t.mock.method(console, 'log', () => {})
  await main(['--arch', `file://${repo}`, '--name', 'from-url', '--yes', '--trust', '--no-install', '--no-git'], cwd)
  assert.ok(!process.exitCode)
  assert.ok(existsSync(join(cwd, 'from-url/AGENTS.md')))
  await main(['--arch-skills', `file://${repo}`, 'go'], cwd)
  assert.equal(process.exitCode, 1)
  process.exitCode = 0
})
