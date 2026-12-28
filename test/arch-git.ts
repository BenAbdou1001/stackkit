// Local git repositories for the tests, so that nothing goes to the network.
import { spawnSync } from 'node:child_process'

import { write } from './arch-fixture.ts'

const who = { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.com' }

export function git(cwd: string, ...args: string[]) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, ...who } })
  if (result.status !== 0) throw new Error(result.stderr)
  return result.stdout.trim()
}

/** Writes `files` in `dir`, commits everything there and returns the commit. */
export function commit(dir: string, files: Record<string, string> = {}) {
  for (const [path, content] of Object.entries(files)) write(dir, path, content)
  git(dir, 'init', '-q')
  git(dir, 'add', '-A')
  git(dir, 'commit', '-q', '-m', 'x', '--allow-empty', '--no-verify')
  return git(dir, 'rev-parse', 'HEAD')
}
