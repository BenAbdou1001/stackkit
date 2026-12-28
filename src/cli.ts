import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { styleText } from 'node:util'

import { cancel, intro, log, note, outro } from '@clack/prompts'

import { addApp, addProblems, readMonorepo } from './add.ts'
import type { Monorepo } from './add.ts'
import { planParts, PRESETS } from './answers.ts'
import type { Answers, Kind, Part } from './answers.ts'
import { writeAi } from './ai.ts'
import { createProject, preflight, setupCommands, SetupError } from './create.ts'
import { detect } from './detect.ts'
import { copyTree } from './files.ts'
import type { Log } from './files.ts'
import { ADD, answersGiven, draftFrom, HELP, ONLY, parseFlags } from './flags.ts'
import type { Action, Flags } from './flags.ts'
import { presetLayers, ROOT, templateValues } from './presets.ts'
import { terminalPrompt } from './prompt.ts'
import {
  Cancelled,
  change,
  collect,
  finalize,
  Invalid,
  KIND_LABELS,
  KINDS,
  nameError,
  stacksOf,
  STEPS,
  summaryLines,
  TOOL_LABELS,
  visible,
} from './questions.ts'
import type { Context, Draft, Prompt } from './questions.ts'
import { runner } from './run.ts'
import { brandTerminal, logo } from './theme.ts'

const version = () => (JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { version: string }).version

const banner = () => {
  console.log(`\n${logo(version())}\n`)
  intro(styleText('dim', 'your stack, set up the same way every time'))
}

const MENU: { value: Action | 'exit'; label: string; hint?: string }[] = [
  { value: 'setup-project', label: 'New project', hint: 'backend, web and mobile in any mix' },
  { value: 'setup-backend', label: 'New backend', hint: 'NestJS or Laravel' },
  { value: 'setup-frontend', label: 'New web front end', hint: 'TanStack Start or React + Vite' },
  { value: 'setup-mobile', label: 'New mobile app', hint: 'Expo' },
  { value: 'setup-cpp', label: 'New C++ project', hint: 'libs and apps, CMake, vcpkg, Catch2' },
  { value: 'setup-ai', label: 'Add the AI environment here', hint: 'keeps your files' },
  { value: 'add', label: 'Add an app to this monorepo', hint: 'run at its root' },
  { value: 'exit', label: 'Exit' },
]

function nextSteps(answers: Answers, parts = planParts(answers), inside = false) {
  const lines: string[] = []
  // a monorepo installs once, at its root, and the apps need the contracts package built
  const shared = answers.monorepo && !answers.install
  if (shared) {
    const enter = inside ? [] : [`  cd ${answers.name}`]
    lines.push(styleText('bold', 'Once'), ...enter, '  pnpm install', `  pnpm --filter @${answers.name}/contracts build`)
  }
  for (const part of parts) {
    const at = [part.repo, part.dir === '.' ? '' : part.dir].filter(Boolean).join('/')
    const steps = [`cd ${shared || inside ? part.dir : at}`]
    if (!answers.install) {
      const own = shared || part.preset === 'api-laravel' || part.preset === 'cpp' ? [] : ['pnpm install']
      steps.push(...own, ...setupCommands(part, answers).map((c) => (c[0] === 'sh' && c[1] === '-c' ? c[2]! : c.join(' '))))
    }
    if (part.preset === 'cpp') {
      lines.push(styleText('bold', PRESETS.cpp.label), ...[...steps, 'sh scripts/check.sh'].map((s) => `  ${s}`))
      continue
    }
    steps.push('copy .env.example to .env and set the values')
    if (part.preset === 'api-nestjs') steps.push('docker compose up -d', 'pnpm db:generate && pnpm db:migrate', 'pnpm dev')
    else if (part.preset === 'api-laravel') steps.push('docker compose up')
    else steps.push('pnpm dev')
    lines.push(styleText('bold', PRESETS[part.preset].label), ...steps.map((s) => `  ${s}`))
  }
  return lines.join('\n')
}

/** Shows the answers until the person creates, changes one, or leaves. */
async function review(
  prompt: Prompt,
  draft: Draft,
  ctx: Context,
  check = (answers: Answers) => preflight(ctx.cwd, answers),
): Promise<Answers | undefined> {
  for (;;) {
    let answers: Answers | undefined
    let problems: string[] = []
    try {
      answers = finalize(draft, ctx)
      problems = check(answers)
    } catch (error) {
      if (!(error instanceof Invalid)) throw error
      problems = [error.message]
    }
    note(summaryLines(draft, ctx).join('\n'), 'Summary')
    if (problems.length) log.warn(problems.join('\n'))
    const next = await prompt.select({
      message: 'All good?',
      options: [
        ...(problems.length ? [] : [{ value: 'create', label: 'Create it' }]),
        { value: 'change', label: 'Change an answer' },
        { value: 'cancel', label: 'Cancel' },
      ],
    })
    if (next === 'create') return answers
    if (next === 'cancel') return undefined
    const key = await prompt.select({
      message: 'Change which one?',
      options: [
        ...visible(draft, ctx)
          .filter((s) => s.key !== 'advanced')
          .map((s) => ({ value: s.key as string, label: s.title })),
        { value: 'back', label: 'Back' },
      ],
    })
    if (key !== 'back') await change(prompt, draft, ctx, key as keyof Draft)
  }
}

async function setup(prompt: Prompt | undefined, flags: Flags, ctx: Context) {
  const draft = draftFrom(flags, ctx.only)
  let answers: Answers | undefined
  if (prompt) {
    // a name from the command line that cannot be used is asked again, not fatal
    const bad = draft.name === undefined ? undefined : nameError(draft.name, ctx.cwd)
    if (bad) {
      log.warn(`${draft.name}: ${bad}`)
      delete draft.name
    }
    await collect(prompt, draft, ctx)
    answers = await review(prompt, draft, ctx)
    if (!answers) return cancel('Nothing was created.')
  } else {
    answers = finalize(draft, ctx)
    note(summaryLines(draft, ctx).join('\n'), 'Summary')
  }
  const quiet = !flags.verbose && Boolean(process.stdout.isTTY)
  const roots = await createProject(ctx.cwd, answers, runner(quiet))
  note(nextSteps(answers), 'Next')
  outro(`${styleText('green', 'Ready:')} ${roots.join(', ')}`)
}

/** The settled answers come from the monorepo; only the new app is asked about. */
async function add(prompt: Prompt | undefined, flags: Flags, cwd: string) {
  const repo: Monorepo = readMonorepo(cwd)
  const missing = KINDS.filter((k) => !repo.parts.some((p) => p.kind === k))
  if (!missing.length) throw new Invalid('This monorepo already has a backend, a web app and a mobile app.')
  const kind: Kind = flags.add
    ? ADD[flags.add]!
    : await prompt!.select({ message: 'Add which part?', options: missing.map((value) => ({ value, label: KIND_LABELS[value] })) })
  if (!missing.includes(kind)) throw new Invalid(`This monorepo already has a ${KIND_LABELS[kind].toLowerCase()}.`)
  log.info(`${repo.name}: ${repo.parts.map((p) => `${PRESETS[p.preset].label} in ${p.dir}`).join(', ') || 'no apps yet'}`)

  const ctx: Context = { cwd, only: kind, add: true }
  const draft: Draft = { ...draftFrom(flags, kind), name: repo.name, tools: repo.tools, git: false, commit: false }
  // what the other apps already use stays
  draft.auth ??= repo.auth || undefined
  if (kind !== 'api') draft.apiPort ??= repo.apiPort
  if (kind !== 'web') draft.webPort ??= repo.webPort
  if (kind !== 'api') draft.database ??= repo.database
  let answers: Answers | undefined
  if (prompt) {
    await collect(prompt, draft, ctx)
    answers = await review(prompt, draft, ctx, (a) => addProblems(repo, a))
    if (!answers) return cancel('Nothing was added.')
  } else {
    answers = finalize(draft, ctx)
    note(summaryLines(draft, ctx).join('\n'), 'Summary')
  }

  const kept = await addApp(repo, answers, runner(!flags.verbose && Boolean(process.stdout.isTTY)))
  const part = planParts(answers).map((p) => ({ ...p, dir: `apps/${kind}` }))
  note(nextSteps(answers, part, true), 'Next')
  const clients = repo.parts.filter((p) => p.kind !== 'api')
  if (kind === 'api' && clients.length) {
    const { apiUrl } = templateValues([...repo.parts, ...part], answers)
    log.warn(`Check that ${clients.map((p) => p.dir).join(' and ')} call ${apiUrl} (VITE_API_URL or EXPO_PUBLIC_API_URL).`)
  }
  if (answers.auth && !repo.auth && repo.parts.length) log.warn('The other apps have no authentication: add it to them too.')
  if (kept.length) note(kept.join('\n'), `You changed these, so add apps/${kind} to them yourself`)
  outro(`${styleText('green', 'Added:')} apps/${kind}`)
}

async function setupAi(prompt: Prompt | undefined, flags: Flags, cwd: string) {
  const draft = draftFrom(flags)
  const named = KINDS.flatMap((k) => (draft[k] ? [draft[k]] : []))
  let parts: Part[] = named.length ? [] : detect(cwd)
  if (parts.length) {
    log.info(`Found ${parts.map((p) => `${PRESETS[p.preset].label} in ${p.dir}`).join(', ')}`)
    if (prompt && !(await prompt.confirm({ message: 'Is that right?', initial: true }))) parts = []
  }
  if (!parts.length) {
    if (!named.length && !prompt) throw new Invalid('No stack found here. Say which with --backend, --web or --mobile.')
    const presets = named.length
      ? named
      : await prompt!.multi({ message: 'Which stacks?', options: [...KINDS, 'native' as const].flatMap(stacksOf), required: true })
    const monorepo = draft.monorepo ?? presets.length > 1
    const planned = planParts({ name: basename(cwd), monorepo, presets, auth: false, tools: [] })
    parts = planned.map((p) => ({ ...p, repo: basename(cwd) }))
  }

  let { name, auth, tools } = draft
  if (readdirSync(cwd).length) name = basename(cwd)
  else name ??= prompt ? await prompt.text({ message: 'Project name', initial: basename(cwd) }) : basename(cwd)
  auth ??= prompt ? await prompt.confirm({ message: 'Does the project use authentication?', initial: false }) : false
  const toolStep = STEPS.find((s) => s.key === 'tools')!
  const allTools = toolStep.fallback(draft, { cwd })
  tools ??= prompt ? await toolStep.ask(prompt, draft, allTools, { cwd }) : allTools
  if (prompt && !(await prompt.confirm({ message: `Write the AI environment into ${cwd}?`, initial: true }))) {
    return cancel('Nothing was written.')
  }

  const written = writeAi(cwd, parts, { name: name!, monorepo: parts.length > 1, auth: auth!, tools: tools! })
  // the checkers and generators the guides point to, only where the app already exists
  const scripts: Log = { written: [], skipped: [] }
  for (const part of parts) {
    if (!existsSync(join(cwd, part.dir))) continue
    for (const layer of presetLayers(part.preset)) {
      const values = { name: name!, ...templateValues(parts, {}) }
      copyTree(join(layer, 'files/scripts'), join(cwd, part.dir), 'scripts', values, scripts)
    }
  }
  log.success(`Wrote ${written.written.length + scripts.written.length} files.`)
  const kept = [...written.skipped, ...scripts.skipped]
  if (kept.length) note(kept.join('\n'), 'Kept your existing files')

  for (const part of parts) {
    const dir = join(cwd, part.dir)
    const runnable = part.preset === 'cpp' || existsSync(join(dir, 'package.json'))
    if (!existsSync(join(dir, 'scripts/check-architecture.mjs')) || !runnable) continue
    const result = spawnSync('node', ['scripts/check-architecture.mjs'], { cwd: dir, encoding: 'utf8' })
    note((result.stdout + result.stderr).trim(), `Architecture check of ${part.dir} (your code was not changed)`)
  }
  outro(`AI environment ready for ${tools!.map((t) => TOOL_LABELS[t]).join(', ')}.`)
}

export async function main(args = process.argv.slice(2), cwd = process.cwd()) {
  try {
    const { values: flags, action: named } = parseFlags(args)
    if (flags.help) return console.log(HELP)
    if (flags.version) return console.log(version())

    const prompt = process.stdin.isTTY && process.stdout.isTTY && !flags.yes ? terminalPrompt : undefined
    let action = named ?? (answersGiven(flags) ? 'setup-project' : undefined)
    if (!action && !prompt) return console.log(HELP)
    if (!prompt && !flags.yes) throw new Invalid('Not a terminal, so nothing can be asked: add --yes.')

    brandTerminal()
    banner()
    if (!action) {
      const picked = await prompt!.select({ message: 'What do you want to do?', options: MENU })
      if (picked === 'exit') return outro('Bye.')
      action = picked as Action
    }
    if (action === 'add') await add(prompt, flags, cwd)
    else if (action === 'setup-ai') await setupAi(prompt, flags, cwd)
    else await setup(prompt, flags, { cwd, only: ONLY[action] })
  } catch (error) {
    if (error instanceof Cancelled) cancel('Cancelled.')
    else if (error instanceof SetupError || error instanceof Invalid) log.error(error.message)
    else throw error
    process.exitCode = 1
  }
}
