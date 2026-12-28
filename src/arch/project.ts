// An architecture as one more preset, so that projects from it get the same AI environment as the built-in stacks.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { basename, delimiter, join } from 'node:path'

import { writeAi } from '../ai.ts'
import { identifiers } from '../answers.ts'
import type { Part, Tool } from '../answers.ts'
import { copyTree, fill, put, walk } from '../files.ts'
import type { Log } from '../files.ts'
import { registerPreset, ROOT } from '../presets.ts'
import type { Preset } from '../presets.ts'
import { Invalid, nameError } from '../questions.ts'
import { SetupError } from '../run.ts'
import type { Run } from '../run.ts'
import { folderProblems } from './format.ts'
import type { Architecture } from './format.ts'
import { shellQuote } from './trust.ts'

/** A skill folder fetched for this project, and where it came from. */
export type SkillFolder = { name: string; dir: string; source: string }

export function asPreset(arch: Architecture, name: string): Preset {
  const values = { name, ...identifiers(name) }
  const filled = (text: string) => fill(text, values)
  const guides = walk(join(arch.dir, 'guides')).filter((f) => f.endsWith('.md')).map(filled).sort()
  const groups = JSON.parse(readFileSync(join(ROOT, 'ai/skills.json'), 'utf8')) as Record<string, string[]>
  return {
    summary: filled(arch.summary),
    language: 'other',
    generator: [],
    remove: [],
    dependencies: {},
    devDependencies: {},
    scripts: {},
    skills: arch.language === 'typescript' ? groups.typescript! : [],
    guideRules: arch.guideRules ?? (guides.length ? [['^(?!guides/|\\.)', guides]] : []),
    protected: [
      ['^scripts/architecture-checks\\.json$', 'The architecture rules are a guardrail. Tell the user instead of editing them.'],
      ['^scripts/check\\.sh$', 'The gate is a guardrail. Tell the user instead of editing it.'],
    ],
    onEdit: arch.onEdit.map(({ match, argv }) => ({ match, argv: argv.map(filled) })),
    rules: arch.rules.map(filled),
    commands: arch.commands.map(([command, does]) => [filled(command), filled(does)]),
  }
}

export const checkScript = (gate: string[][]) => `#!/bin/sh
# The one gate. Run: sh scripts/check.sh
set -e
cd "$(dirname "$0")/.."
node scripts/check-ai-environment.mjs
node scripts/check-architecture.mjs
${gate.map((argv) => `${shellQuote(argv)}\n`).join('')}`

/** The tools PATH does not have. They are looked up, never run: not every tool answers --version. */
export function missingTools(names: string[]) {
  const folders = (process.env.PATH ?? '').split(delimiter)
  const endings = process.platform === 'win32' ? ['', '.exe', '.cmd', '.bat'] : ['']
  return names.filter((name) => !folders.some((f) => endings.some((end) => existsSync(join(f, name + end)))))
}

/** The checks with the placeholders filled. In a pattern the name is text, not part of the pattern. */
function filledChecks(arch: Architecture, name: string): Architecture['checks'] {
  const values = { name, ...identifiers(name) }
  const literal = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')]))
  const pattern = (text: string) => {
    const filled = fill(text, literal)
    try {
      new RegExp(filled)
    } catch {
      throw new Invalid(`checks: "${text}" is not a regular expression once the project name is filled in`)
    }
    return filled
  }
  return {
    forbid: arch.checks.forbid.map((c) => ({ in: pattern(c.in), text: fill(c.text, values), why: fill(c.why, values) })),
    names: arch.checks.names.map((c) => ({ in: pattern(c.in), match: pattern(c.match), why: fill(c.why, values) })),
  }
}

/** Everything that depends on the real name is looked at before the first file is written. */
function checkName(arch: Architecture, name: string) {
  const problems = folderProblems(arch.dir, name)
  if (problems.length) throw new Invalid(problems.join('\n'))
  filledChecks(arch, name)
}

/** What is left to the person after --no-install, ready to paste. */
export function laterSteps(arch: Architecture, name: string) {
  const values = { name, ...identifiers(name) }
  return [...arch.setup.map((argv) => shellQuote(argv.map((a) => fill(a, values)))), 'sh scripts/check.sh']
}

/** The checks, the gate and the AI environment. Existing files are kept. */
function writeEnvironment(root: string, arch: Architecture, name: string, tools: Tool[], skills: SkillFolder[]): Log {
  const values = { name, ...identifiers(name) }
  const log: Log = { written: [], skipped: [] }
  put(root, 'scripts/architecture-checks.json', `${JSON.stringify(filledChecks(arch, name), null, 2)}\n`, log)
  const gate = arch.gate.map((argv) => argv.map((a) => fill(a, values)))
  put(root, 'scripts/check.sh', checkScript(gate), log)
  // a checker the folder brought is already there, and stays
  put(root, 'scripts/check-architecture.mjs', readFileSync(join(ROOT, 'arch/check-architecture.mjs')), log)

  registerPreset('custom', asPreset(arch, name), [arch.dir, join(ROOT, 'arch/layer')])
  const part: Part = { preset: 'custom', kind: 'custom', repo: name, dir: '.' }
  const ai = writeAi(root, [part], { name, monorepo: false, auth: false, tools, skillFolders: skills })
  return { written: [...log.written, ...ai.written], skipped: [...log.skipped, ...ai.skipped] }
}

export type CreateOptions = { name: string; tools: Tool[]; git?: boolean; commit?: boolean; install?: boolean }

export async function createFromArchitecture(
  cwd: string,
  arch: Architecture,
  { name, tools, git = true, commit = false, install = true }: CreateOptions,
  run: Run,
  skills: SkillFolder[] = [],
) {
  const bad = nameError(name, cwd)
  if (bad) throw new Invalid(`${name}: ${bad}`)
  checkName(arch, name)
  const missing = missingTools([...(git ? ['git'] : []), ...(install ? arch.requires : [])])
  if (missing.length) {
    throw new SetupError(`Not installed: ${missing.join(', ')}. Install ${missing.length > 1 ? 'them' : 'it'}, or use --no-install.`)
  }

  const root = join(cwd, name)
  mkdirSync(root, { recursive: true })
  const values = { name, ...identifiers(name) }
  copyTree(join(arch.dir, 'files'), root, '.', values, { written: [], skipped: [] }, true)
  writeEnvironment(root, arch, name, tools, skills)

  if (git) {
    await run('Start a git repository', ['git', 'init', '-q'], root)
    await run('Turn on the git hooks', ['git', 'config', 'core.hooksPath', '.githooks'], root)
  }
  if (install) {
    for (const argv of arch.setup) {
      const filled = argv.map((a) => fill(a, values))
      await run(`Set up: ${filled.slice(0, 4).join(' ')}`, filled, root)
    }
    await run(`Check ${name}`, ['sh', 'scripts/check.sh'], root)
  }
  if (git && commit) {
    await run('Commit', ['git', 'add', '-A'], root)
    await run('First commit', ['git', 'commit', '-q', '-m', 'chore: initial commit'], root)
  }
  return root
}

/** For a project that already exists: no starter files, and nothing of its own is replaced. */
export function addEnvironment(cwd: string, arch: Architecture, { tools }: { tools: Tool[] }, skills: SkillFolder[] = []): Log {
  const name = basename(cwd)
  checkName(arch, name)
  const log: Log = { written: [], skipped: [] }
  copyTree(join(arch.dir, 'files/scripts'), cwd, 'scripts', { name, ...identifiers(name) }, log)
  const rest = writeEnvironment(cwd, arch, name, tools, skills)
  return { written: [...log.written, ...rest.written], skipped: [...log.skipped, ...rest.skipped] }
}

/** The checker's own words about an existing project. Its code is not changed. */
export function checkReport(cwd: string) {
  const result = spawnSync('node', ['scripts/check-architecture.mjs'], { cwd, encoding: 'utf8' })
  return (result.stdout + result.stderr).trim()
}
