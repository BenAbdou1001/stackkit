// Skills from other repositories: fetched at one commit, checked against the hash the architecture pins.
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'

import { hashFolder } from '../files.ts'
import { Invalid } from '../questions.ts'
import { SetupError } from '../run.ts'
import { SKILL_NAME, SKILL_SOURCE, validateArchitecture } from './format.ts'
import { frontMatter, RUNS_OR_FREES } from './front-matter.ts'
import type { PinnedSkill } from './format.ts'
import type { SkillFolder } from './project.ts'
import { listTree } from './safety.ts'

export type Fetched = { dir: string; license: string; commit: string; sha256: string }

type Repo = { dir: string; head: string }

const temp = () => mkdtempSync(join(tmpdir(), 'stackkit-skill-'))
const LICENSE = /^licen[cs]e(\.\w+)?$/i

function git(source: string, cwd: string, ...args: string[]) {
  // no prompt for a password: a repository that asks for one is not a public skill
  const result = spawnSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } })
  if (result.status !== 0) throw new SetupError(`Could not fetch ${source}: ${(result.stderr || String(result.error)).trim()}`)
  return result.stdout.trim()
}

/** The files of `source` at `commit`, without git's own. The same bytes on every system, so the hash holds. */
function checkout(source: string, commit: string): Repo {
  const dir = temp()
  const url = `${process.env.STACKKIT_SKILL_BASE ?? 'https://github.com/'}${source}`
  git(source, dir, 'init', '-q')
  git(source, dir, 'fetch', '-q', '--depth', '1', '--', url, commit)
  git(source, dir, '-c', 'core.autocrlf=false', '-c', 'core.eol=lf', 'checkout', '-q', 'FETCH_HEAD')
  const head = git(source, dir, 'rev-parse', 'HEAD')
  rmSync(join(dir, '.git'), { recursive: true, force: true })
  return { dir, head }
}

const skillName = (file: string, fallback: string) =>
  /^---\r?\n[\s\S]*?^name:[ \t]*["']?([\w-]+)/m.exec(readFileSync(file, 'utf8'))?.[1] ?? fallback

function license(dir: string) {
  const file = listTree(dir).files.find((f) => LICENSE.test(f))
  if (!file) return 'unknown'
  const text = readFileSync(join(dir, file), 'utf8')
  if (/MIT License|Permission is hereby granted, free of charge/.test(text)) return 'MIT'
  return /Apache License/.test(text) ? 'Apache-2.0' : 'see LICENSE'
}

function copySkill(repo: Repo, source: string, name: string): Fetched {
  const found = listTree(repo.dir)
    .files.filter((f) => basename(f) === 'SKILL.md')
    .filter((f) => skillName(join(repo.dir, f), dirname(f) === '.' ? basename(source) : basename(dirname(f))) === name)
    // a repository may ship one skill for several tools: the nearest to the top is the original
    .sort((a, b) => a.length - b.length)[0]
  if (!found) throw new SetupError(`${source} has no skill named "${name}".`)

  const folder = join(repo.dir, dirname(found))
  const { files, problems } = listTree(folder)
  if (problems.length) throw new SetupError(`${source}@${name}: ${problems.join(', ')}`)
  for (const file of files.filter((f) => basename(f).toLowerCase() === 'skill.md')) {
    const field = RUNS_OR_FREES.exec(frontMatter(readFileSync(join(folder, file), 'utf8')) ?? '')?.[1]
    if (field) throw new SetupError(`${source}@${name}: its front matter has "${field}", which runs code or lifts prompts.`)
  }
  const dir = temp()
  const copy = (from: string, to: string) => {
    mkdirSync(dirname(join(dir, to)), { recursive: true })
    writeFileSync(join(dir, to), readFileSync(from))
  }
  for (const file of files) copy(join(folder, file), file)
  // the licence of the repository travels with the skill
  if (!files.some((f) => LICENSE.test(f))) {
    for (const file of listTree(repo.dir).files.filter((f) => LICENSE.test(f))) copy(join(repo.dir, file), file)
  }
  return { dir, license: license(dir), commit: repo.head, sha256: hashFolder(dir) }
}

type Fetch = (source: string, name: string, commit?: string) => Fetched

/** Gives `work` a fetch that reads each repository once, and removes the copies after it. */
export function withRepos<T>(work: (fetch: Fetch) => T): T {
  const repos = new Map<string, Repo>()
  try {
    return work((source, name, commit = 'HEAD') => {
      const key = `${source}#${commit}`
      if (!repos.has(key)) repos.set(key, checkout(source, commit))
      return copySkill(repos.get(key)!, source, name)
    })
  } finally {
    for (const { dir } of repos.values()) rmSync(dir, { recursive: true, force: true })
  }
}

export const fetchSkill: Fetch = (source, name, commit) => withRepos((fetch) => fetch(source, name, commit))

/** Every pinned skill, or an error before anything of the project is written. */
export function fetchPinned(skills: PinnedSkill[]): SkillFolder[] {
  return withRepos((fetch) =>
    skills.map(({ source, name, commit, sha256 }) => {
      const fetched = fetch(source, name, commit)
      if (fetched.sha256 !== sha256) {
        throw new SetupError(`${source}@${name}: the content differs from what architecture.json pins. Read it, then pin it again.`)
      }
      return { name, dir: fetched.dir, source: `${source}@${commit}` }
    }),
  )
}

export type Found = { source: string; name: string; installs: number }

/** The skills of skills.sh for each word, most installed first. */
export async function searchSkills(words: string[]): Promise<Found[]> {
  const api = process.env.STACKKIT_SKILLS_API ?? 'https://skills.sh'
  const all = new Map<string, Found>()
  for (const word of words) {
    let skills: { source: string; skillId: string; installs: number }[]
    try {
      const url = `${api}/api/search?q=${encodeURIComponent(word)}&limit=20`
      const response = await fetch(url, { signal: AbortSignal.timeout(15_000) })
      if (!response.ok) throw new Error(`status ${response.status}`)
      skills = ((await response.json()) as { skills: typeof skills }).skills
    } catch (error) {
      throw new SetupError(`skills.sh did not answer for "${word}": ${(error as Error).message}`)
    }
    for (const { source, skillId, installs } of skills) {
      // only repositories that can be fetched, and names that can be installed
      if (SKILL_SOURCE.test(source) && SKILL_NAME.test(skillId)) {
        all.set(`${source}@${skillId}`, { source, name: skillId, installs: Number(installs) || 0 })
      }
    }
  }
  return [...all.values()].sort((a, b) => b.installs - a.installs)
}

/** Pins `skills` in architecture.json. The same skill again replaces its pin. */
export function addSkills(dir: string, skills: PinnedSkill[]) {
  const path = join(dir, 'architecture.json')
  const before = readFileSync(path, 'utf8')
  const json = JSON.parse(before) as { skills?: PinnedSkill[] }
  const key = (skill: PinnedSkill) => `${skill.source}@${skill.name}`
  const added = new Set(skills.map(key))
  json.skills = [...(json.skills ?? []).filter((s) => !added.has(key(s))), ...skills]
  writeFileSync(path, `${JSON.stringify(json, null, 2)}\n`)
  // a folder may still be unfinished: only what is wrong with the skills stops them
  const problems = validateArchitecture(dir).problems.filter((p) => p.startsWith('skills'))
  if (problems.length) {
    writeFileSync(path, before)
    throw new Invalid(problems.join('\n'))
  }
}
