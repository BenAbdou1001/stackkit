// A small, valid architecture folder for the tests, with whatever a test changes laid over it.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after } from 'node:test'

import type { PinnedSkill } from '../src/arch/format.ts'

const made: string[] = []
after(() => {
  for (const dir of made) rmSync(dir, { recursive: true, force: true })
})

export function tempDir(label = 'arch') {
  const dir = mkdtempSync(join(tmpdir(), `stackkit-${label}-`))
  made.push(dir)
  return dir
}

export function write(root: string, path: string, content: string) {
  mkdirSync(dirname(join(root, path)), { recursive: true })
  writeFileSync(join(root, path), content)
}

export const pinned: PinnedSkill = { source: 'owner/repo', name: 'go-pro', commit: 'a'.repeat(40), sha256: 'b'.repeat(64) }

export const DEFAULT_CHECKS = {
  forbid: [{ in: '^internal/domain/', text: '"database/sql"', why: 'The domain does not know the database.' }],
  names: [{ in: '^internal/', match: '^[a-z0-9_]+\\.go$', why: 'File names are snake_case.' }],
}

export function makeArch(json: Record<string, unknown> = {}, files: Record<string, string> = {}) {
  const dir = tempDir()
  const architecture = {
    format: 1,
    name: 'go-service',
    language: 'go',
    rules: ['Handlers call services; services call stores.'],
    gate: [['node', '--version']],
    checks: DEFAULT_CHECKS,
    ...json,
  }
  const all = {
    'architecture.json': JSON.stringify(architecture, null, 2),
    'guides/architecture.md': '# Architecture\n',
    'files/internal/domain/user.go': 'package domain\n',
    ...files,
  }
  for (const [path, content] of Object.entries(all)) write(dir, path, content)
  return dir
}
