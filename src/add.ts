// `--add`: one more app in a monorepo that already exists.
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync, appendFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { TOOLS } from './answers.ts'
import type { Answers, Kind, Part, Tool } from './answers.ts'
import { writeAi } from './ai.ts'
import type { AiOptions } from './ai.ts'
import { createPart, setUp, SetupError, toolProblems, writeContracts } from './create.ts'
import { detect } from './detect.ts'
import { put, walk } from './files.ts'
import type { Log } from './files.ts'
import { loadPreset } from './presets.ts'
import { Invalid } from './questions.ts'
import type { Run } from './run.ts'

export type Monorepo = {
  root: string
  name: string
  parts: Part[]
  tools: Tool[]
  auth: boolean
  libs: string[]
  apiPort?: number
  webPort?: number
  database?: string
}

const text = (path: string) => (existsSync(path) ? readFileSync(path, 'utf8') : '')
const json = (path: string) => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : undefined)
const AUTH_FOLDERS = ['src/modules/auth', 'app/Domain/Auth', 'src/features/auth']

/** What the monorepo at `root` already holds, read back from its files. */
export function readMonorepo(root: string): Monorepo {
  const manifest = json(join(root, 'package.json'))
  const workspace = text(join(root, 'pnpm-workspace.yaml'))
  if (!manifest?.name || !/['"\s-]apps\/\*/.test(workspace)) {
    throw new Invalid('Not a pnpm monorepo with apps/*. Run --add at the root of one.')
  }
  const parts = detect(root).filter((p) => p.dir.startsWith('apps/'))
  const at = (kind: Kind) => parts.find((p) => p.kind === kind)
  // AGENTS.md states each app's port, the compose file the database
  const agents = text(join(root, 'AGENTS.md'))
  const port = (part?: Part) => {
    const found = part && agents.match(new RegExp(`\`${part.dir}\`:.*\\(port (\\d+)\\)`))
    return found ? Number(found[1]) : part && loadPreset(part.preset).port
  }
  const api = at('api')
  const dependencies = Object.assign({}, ...parts.map((p) => json(join(root, p.dir, 'package.json'))?.dependencies))
  const libs = parts.flatMap((p) =>
    Object.entries(loadPreset(p.preset).optional ?? {}).flatMap(([id, lib]) =>
      Object.keys(lib.dependencies).every((d) => d in dependencies) ? [id] : [],
    ),
  )
  return {
    root,
    name: manifest.name,
    parts,
    tools: json(join(root, '.claude/stack.json'))?.tools ?? [...TOOLS],
    auth:
      existsSync(join(root, 'packages/contracts/src/auth.ts')) ||
      parts.some((p) => AUTH_FOLDERS.some((folder) => existsSync(join(root, p.dir, folder)))),
    libs: [...new Set(libs)],
    apiPort: port(api),
    webPort: port(at('web')),
    database: api && text(join(root, api.dir, 'docker-compose.yml')).match(/POSTGRES_DB:\s*(\w+)/)?.[1],
  }
}

/** Everything that would stop the addition, found before anything is created. */
export function addProblems(repo: Monorepo, answers: Answers): string[] {
  const part = newPart(repo, answers)
  const problems = toolProblems([part], true)
  const dir = join(repo.root, part.dir)
  if (existsSync(dir) && readdirSync(dir).length) problems.push(`${part.dir} exists and is not empty.`)
  const taken = part.kind === 'api' ? repo.webPort : part.kind === 'web' ? repo.apiPort : undefined
  const wanted = part.kind === 'api' ? answers.apiPort : answers.webPort
  if (taken && taken === wanted) problems.push(`Port ${wanted} is already used by another app.`)
  const shared = loadPreset(part.preset).language === 'typescript'
  if (shared && !text(join(repo.root, 'pnpm-workspace.yaml')).includes('packages/*')) {
    problems.push('Add packages/* to pnpm-workspace.yaml: the shared contracts package lives there.')
  }
  return problems
}

export function newPart(repo: Monorepo, answers: Answers): Part {
  const preset = answers.presets[0]!
  const kind = preset.split('-')[0] as Kind
  return { preset, kind, repo: repo.name, dir: `apps/${kind}` }
}

/**
 * Brings the AI environment up to the new list of apps. A file that is still what stackkit wrote is replaced; a file
 * someone changed is kept and returned, except `stack.json` and `.gitignore`, which only gain lines.
 */
export function updateAi(root: string, before: [Part[], AiOptions], after: [Part[], AiOptions]) {
  const scratch = mkdtempSync(join(tmpdir(), 'stackkit-add-'))
  const [was, now] = [join(scratch, 'was'), join(scratch, 'now')]
  const kept: string[] = []
  const log: Log = { written: [], skipped: [] }
  try {
    if (before[0].length) writeAi(was, ...before)
    writeAi(now, ...after)
    for (const file of walk(now)) {
      const target = join(root, file)
      const next = readFileSync(join(now, file))
      if (!existsSync(target)) {
        put(root, file, next, log)
        continue
      }
      const current = readFileSync(target)
      if (current.equals(next)) continue
      const old = existsSync(join(was, file)) ? readFileSync(join(was, file)) : undefined
      if (old?.equals(next)) continue
      if (old?.equals(current)) put(root, file, next, log, true)
      else if (file === '.claude/stack.json') writeFileSync(target, mergeStack(current.toString(), next.toString()))
      else if (file === '.gitignore') {
        const have = current.toString().split('\n')
        const missing = next.toString().split('\n').filter((line) => line && !have.includes(line))
        if (missing.length) appendFileSync(target, `${missing.join('\n')}\n`)
      } else kept.push(file)
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
  return kept
}

function mergeStack(current: string, next: string) {
  const stack = JSON.parse(current)
  const added = JSON.parse(next)
  const union = (a: unknown[] = [], b: unknown[] = []) => [
    ...a,
    ...b.filter((item) => !a.some((have) => JSON.stringify(have) === JSON.stringify(item))),
  ]
  const apps = [...stack.apps, ...added.apps.filter((n: Part) => !stack.apps.some((a: Part) => a.dir === n.dir))]
  for (const key of ['guideRules', 'protected', 'vendoredSkills']) stack[key] = union(stack[key], added[key])
  return `${JSON.stringify({ ...stack, apps }, null, 2)}\n`
}

/** Creates the app and returns the files of the AI environment that were left for the person to update. */
export async function addApp(repo: Monorepo, answers: Answers, run: Run): Promise<string[]> {
  const problems = addProblems(repo, answers)
  if (problems.length) throw new SetupError(problems.join('\n'))

  const { root, name } = repo
  const part = newPart(repo, answers)
  // the order detect() reads them back in, or the next --add sees every list as edited
  const parts = [...repo.parts, part].sort((a, b) => a.dir.localeCompare(b.dir))
  const typescript = loadPreset(part.preset).language === 'typescript'
  if (typescript) writeContracts(root, answers)
  await createPart(root, part, answers, parts, run, parts)

  const options = { name, monorepo: true, tools: repo.tools }
  const settings = { apiPort: answers.apiPort, webPort: answers.webPort, database: answers.database }
  const kept = updateAi(
    root,
    [repo.parts, { ...options, auth: repo.auth, ...settings, libs: repo.libs }],
    [parts, { ...options, auth: repo.auth || answers.auth, ...settings, libs: [...new Set([...repo.libs, ...(answers.libs ?? [])])] }],
  )

  if (answers.install !== false) {
    await run('Install packages', ['pnpm', 'install', '--no-frozen-lockfile'], root)
    await setUp(root, [part], answers, typescript, run)
    // only what is new gets formatted: the other apps are the person's
    const fresh = [`@${name}/${part.kind}`, ...(typescript && !repo.parts.length ? [`@${name}/contracts`] : [])]
    await run('Format', ['pnpm', ...fresh.flatMap((f) => ['--filter', f]), 'run', 'format'], root)
    if (json(join(root, 'package.json')).scripts?.check) await run(`Check ${name}`, ['pnpm', 'check'], root)
  }
  return kept
}
