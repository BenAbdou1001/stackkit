// What the person names (a saved architecture, a path or a git URL) to the folder it lives in.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { Invalid } from '../questions.ts'
import { SetupError } from '../run.ts'
import { stackkitHome } from './format.ts'

export type Source = { dir: string; source: string; commit?: string }

/** Only these are cloned: git's other transports can run commands. */
export const isUrl = (ref: string) => /^(https|ssh|file):\/\/|^git@/.test(ref)

function git(cwd: string | undefined, ref: string, ...args: string[]) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } })
  if (result.status !== 0) throw new SetupError(`Could not clone ${ref}: ${(result.stderr || String(result.error)).trim()}`)
  return result.stdout.trim()
}

/** A fresh copy every time, so what is shown and used is what the repository holds now. */
function clone(ref: string): Source {
  // a token in the address is neither shown nor stored
  const source = ref.replace(/^https:\/\/[^/@]+@/, 'https://')
  const dir = join(stackkitHome(), 'cache', createHash('sha256').update(source).digest('hex'))
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(join(stackkitHome(), 'cache'), { recursive: true })
  git(undefined, source, 'clone', '-q', '--depth', '1', '--', ref, dir)
  const commit = git(dir, source, 'rev-parse', 'HEAD')
  // its config holds the address as it was given, token and all
  rmSync(join(dir, '.git'), { recursive: true, force: true })
  return { dir, source, commit }
}

export function resolveArchitecture(ref: string, cwd: string): Source {
  if (isUrl(ref)) return clone(ref)
  const isPath = ref.includes('/') || ref.startsWith('.')
  const places = [...(isPath ? [] : [join(stackkitHome(), 'architectures', ref)]), resolve(cwd, ref)]
  const dir = places.find((place) => existsSync(place))
  if (!dir) throw new Invalid(`Architecture "${ref}" not found. Looked in ${places.join(' and ')}.`)
  return { dir, source: dir }
}
