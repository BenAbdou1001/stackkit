// architecture.json: its shape, and every problem a folder has before it is used.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { reincluded } from '../ai.ts'
import { identifiers, NAME_PATTERN, PRESETS } from '../answers.ts'
import { fill, put, realName, walk } from '../files.ts'
import { ROOT } from '../presets.ts'
import { Invalid } from '../questions.ts'
import { unknownField } from './front-matter.ts'
import { fold, listTree, reservedPath, unsafePath, visible } from './safety.ts'

export type PinnedSkill = { source: string; name: string; commit: string; sha256: string }
export type Architecture = {
  dir: string
  name: string
  label: string
  summary: string
  language?: string
  rules: string[]
  requires: string[]
  setup: string[][]
  gate: string[][]
  onEdit: { match: string; argv: string[] }[]
  checks: { forbid: { in: string; text: string; why: string }[]; names: { in: string; match: string; why: string }[] }
  skills: PinnedSkill[]
  commands: [string, string][]
  guideRules?: [string, string[]][]
}

export const stackkitHome = () => process.env.STACKKIT_HOME ?? join(homedir(), '.stackkit')

export const SKILL_SOURCE = /^(?![-.])[\w.-]+\/[\w.-]+$/
export const SKILL_NAME = /^[a-z0-9][a-z0-9-]*$/
/** A name of an architecture cannot be read as a built-in stack. */
export const BUILT_IN = [...Object.keys(PRESETS), 'nestjs', 'laravel', 'start', 'tanstack-start', 'vite', 'expo', 'custom']

const FIELDS = ['format', 'name', 'label', 'summary', 'language', 'rules', 'requires', 'setup', 'gate', 'onEdit',
  'checks', 'skills', 'commands', 'guideRules']

type Json = Record<string, unknown>
const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== ''
const isArgv = (value: unknown) =>
  Array.isArray(value) && isText(value[0]) && value.every((a) => typeof a === 'string' && !a.includes('\0'))
const isRegex = (value: unknown) => {
  if (!isText(value)) return false
  try {
    new RegExp(value)
    return true
  } catch {
    return false
  }
}

type Check = [ok: (value: unknown) => boolean, expected: string]
const TEXT: Check = [isText, 'a text that is not empty']
const REGEX: Check = [isRegex, 'a regular expression']
const ARGV: Check = [isArgv, 'a list of arguments, such as ["go", "test"]']

/** Every problem of the parsed JSON, each starting with the field it is about. */
function jsonProblems(json: Json): string[] {
  const problems: string[] = []
  const expect = (ok: boolean, field: string, expected: string) => void (ok || problems.push(`${field}: must be ${expected}`))
  const unknown = (value: Json, known: string[], prefix: string) => {
    for (const key of Object.keys(value)) if (!known.includes(key)) problems.push(`${prefix}${key}: unknown field`)
  }
  const list = (field: string, value: unknown, each: (entry: unknown, at: string) => void) => {
    if (value === undefined) return
    if (!Array.isArray(value)) return void problems.push(`${field}: must be a list`)
    value.forEach((entry, i) => each(entry, `${field}[${i}]`))
  }
  const records = (field: string, value: unknown, shape: Record<string, Check>) =>
    list(field, value, (entry, at) => {
      if (!isObject(entry)) return void problems.push(`${at}: must be an object`)
      unknown(entry, Object.keys(shape), `${at}.`)
      for (const [key, [ok, expected]] of Object.entries(shape)) expect(ok(entry[key]), `${at}.${key}`, expected)
    })

  unknown(json, FIELDS, '')
  expect(json.format === 1, 'format', '1')
  if (!isText(json.name) || !NAME_PATTERN.test(json.name)) {
    problems.push('name: must be 3 to 50 lowercase letters, digits and hyphens, such as go-service')
  } else if (BUILT_IN.includes(json.name)) problems.push(`name: "${json.name}" is a built-in stack`)
  for (const field of ['label', 'summary', 'language']) {
    if (json[field] !== undefined) expect(isText(json[field]), field, TEXT[1])
  }
  if (!Array.isArray(json.rules) || !json.rules.length) problems.push('rules: add at least one rule')
  else list('rules', json.rules, (rule, at) => expect(isText(rule), at, TEXT[1]))
  list('requires', json.requires, (tool, at) => expect(isText(tool) && /^[\w.+-]+$/.test(tool), at, 'the name of a tool'))
  for (const field of ['setup', 'gate']) list(field, json[field], (argv, at) => expect(isArgv(argv), at, ARGV[1]))
  records('onEdit', json.onEdit, { match: REGEX, argv: ARGV })
  if (json.checks !== undefined) {
    if (!isObject(json.checks)) problems.push('checks: must be an object')
    else {
      unknown(json.checks, ['forbid', 'names'], 'checks.')
      records('checks.forbid', json.checks.forbid, { in: REGEX, text: TEXT, why: TEXT })
      records('checks.names', json.checks.names, { in: REGEX, match: REGEX, why: TEXT })
    }
  }
  records('skills', json.skills, {
    source: [(v) => isText(v) && SKILL_SOURCE.test(v), 'a repository such as owner/repo'],
    name: [(v) => isText(v) && SKILL_NAME.test(v), 'the name of a skill'],
    commit: [(v) => isText(v) && /^[0-9a-f]{40}$/.test(v), 'a full commit hash'],
    sha256: [(v) => isText(v) && /^[0-9a-f]{64}$/.test(v), 'a sha256 hash'],
  })
  list('commands', json.commands, (row, at) =>
    expect(Array.isArray(row) && row.length === 2 && row.every(isText), at, 'a pair: the command and what it does'),
  )
  list('guideRules', json.guideRules, (row, at) =>
    expect(
      Array.isArray(row) && row.length === 2 && isRegex(row[0]) && Array.isArray(row[1]) && row[1].every(isText),
      at,
      'a pair: a regular expression and a list of guide names',
    ),
  )
  return problems
}

/** Skill names stackkit installs itself. */
function takenSkills() {
  const own = ['ai/skills', 'ai/core/claude/skills'].flatMap((dir) => walk(join(ROOT, dir)).map((f) => f.split('/')[0]!))
  return new Set([...own, 'engineering-guides'].map(fold))
}

/** A skill is installed under its name, so each name is used once. */
function skillProblems(dir: string, skills: unknown) {
  if (!Array.isArray(skills)) return []
  const taken = takenSkills()
  for (const file of listTree(dir).files) if (file.startsWith('skills/')) taken.add(fold(file.split('/')[1]!))
  return skills.flatMap((skill: unknown, i) => {
    if (!isObject(skill) || !isText(skill.name)) return []
    const name = fold(skill.name)
    if (taken.has(name)) return [`skills[${i}].name: "${skill.name}" is already a skill of this project`]
    taken.add(name)
    return []
  })
}

const ENTRIES = ['architecture.json', 'notes.md', 'guides', 'files', 'agents', 'commands', 'skills', 'github']
const COPIED = ['files', 'github', 'guides', 'agents', 'commands', 'skills']
/** What a starter .gitignore may not hide: without these in git, a teammate has no guardrails. */
const GUARDRAILS = ['.claude/settings.json', '.claude/stack.json', '.claude/hooks/guard.mjs',
  '.claude/skills/engineering-guides/SKILL.md', '.githooks/pre-commit', '.github/workflows/ci.yml', 'scripts/check.sh',
  'scripts/check-architecture.mjs', 'scripts/check-ai-environment.mjs', 'scripts/architecture-checks.json',
  'guides/stack/architecture.md', 'AGENTS.md', 'CLAUDE.md', 'skills-lock.json']

/** The guardrails git would leave out, asked of git itself because its patterns have too many forms. */
function hiddenByGitignore(dir: string, files: string[], values: Record<string, string>) {
  const ignores = files.flatMap((file) => {
    if (!file.startsWith('files/')) return []
    const target = fill(realName(file.slice('files/'.length)), values)
    return /(^|\/)\.gitignore$/i.test(target) ? [[file, target] as const] : []
  })
  if (!ignores.length) return []
  const root = mkdtempSync(join(tmpdir(), 'stackkit-ignore-'))
  try {
    for (const [file, target] of ignores) {
      const text = readFileSync(join(dir, file), 'utf8')
      const lines = text.split('\n').map((line) => line.trim())
      put(root, target, [text, ...(target === '.gitignore' ? reincluded(lines) : [])].join('\n'), { written: [], skipped: [] })
    }
    spawnSync('git', ['init', '-q'], { cwd: root })
    const result = spawnSync('git', ['-c', 'core.excludesFile=/dev/null', 'check-ignore', '--no-index', ...GUARDRAILS], {
      cwd: root,
      encoding: 'utf8',
    })
    return (result.stdout ?? '').split('\n').filter(Boolean)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

/** Every problem of the files around architecture.json, for a project of this name: nothing may replace what stackkit writes. */
export function folderProblems(dir: string, name: string): string[] {
  const { files, problems } = listTree(dir)
  const skills = takenSkills()
  const values = { name, ...identifiers(name) }
  for (const file of files) {
    const [top, ...rest] = file.split('/') as [string, ...string[]]
    const entry = ENTRIES.find((known) => known === fold(top).replace(/[. ]+$/, ''))
    if (entry && entry !== top) problems.push(`${top}: write it "${entry}"`)
    if (!COPIED.includes(top)) continue
    const path = rest.join('/')
    // the path as written, then as it lands once the placeholders are filled
    const target = fill(realName(path), values)
    const lands = top === 'github' ? `.github/${target}` : target
    const inProject = top === 'files' || top === 'github'
    const reason = unsafePath(path) ?? (inProject ? reservedPath(lands) : unsafePath(lands))
    if (reason) problems.push(`${file}: ${reason}`)
    else if (top === 'agents' || top === 'commands') {
      if (existsSync(join(ROOT, 'ai/core/claude', top, fold(target)))) problems.push(`${file}: stackkit already writes this file`)
    } else if (top === 'skills' && rest.length > 1 && skills.has(fold(target.split('/')[0]!))) {
      problems.push(`skills/${rest[0]}: stackkit already has a skill with this name`)
    }
    if (/^(agents|commands)\/.*\.md$|^skills\/.*(^|\/)skill\.md$/i.test(file)) {
      const line = unknownField(readFileSync(join(dir, file), 'utf8'))
      if (line) problems.push(`${file}: front matter may not say "${line.trim()}"`)
    }
  }
  for (const path of hiddenByGitignore(dir, files, values)) {
    problems.push(`files/: a .gitignore keeps ${path} out of git`)
  }
  return [...new Set(problems)]
}

export function validateArchitecture(dir: string): { problems: string[]; arch?: Architecture } {
  const path = join(dir, 'architecture.json')
  if (!existsSync(path)) return { problems: ['architecture.json: missing'] }
  let json: unknown
  try {
    json = JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    return { problems: [visible(`architecture.json: not valid JSON (${(error as Error).message})`)] }
  }
  if (!isObject(json)) return { problems: ['architecture.json: must be an object'] }
  const name = typeof json.name === 'string' && NAME_PATTERN.test(json.name) ? json.name : 'project'
  const problems = [...jsonProblems(json), ...skillProblems(dir, json.skills), ...folderProblems(dir, name)].map(visible)
  if (problems.length) return { problems }

  const given = json as Partial<Architecture> & { name: string; rules: string[] }
  const label = given.label ?? given.name
  const arch: Architecture = {
    ...given,
    dir: resolve(dir),
    label,
    summary: given.summary ?? label,
    requires: given.requires ?? [],
    setup: given.setup ?? [],
    gate: given.gate ?? [],
    onEdit: given.onEdit ?? [],
    checks: { forbid: given.checks?.forbid ?? [], names: given.checks?.names ?? [] },
    skills: given.skills ?? [],
    commands: given.commands ?? [],
  }
  return { problems, arch }
}

export function loadArchitecture(dir: string): Architecture {
  const { problems, arch } = validateArchitecture(dir)
  if (!arch) throw new Invalid(problems.join('\n'))
  return arch
}
