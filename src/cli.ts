import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { basename, join } from 'node:path'
import { styleText } from 'node:util'

import { cancel, log, note, outro } from '@clack/prompts'

import { addApp, addProblems, readMonorepo } from './add.ts'
import type { Monorepo } from './add.ts'
import { planParts, PRESETS, TOOLS } from './answers.ts'
import type { Answers, Kind, Part } from './answers.ts'
import { writeAi } from './ai.ts'
import type { Architecture } from './arch/format.ts'
import { loadArchitecture, validateArchitecture } from './arch/format.ts'
import { addEnvironment, checkReport, createFromArchitecture, laterSteps } from './arch/project.ts'
import { newArchitecture, savedArchitectures } from './arch/scaffold.ts'
import { addSkills, fetchPinned, searchSkills, withRepos } from './arch/skills.ts'
import type { Fetched } from './arch/skills.ts'
import { snapshot } from './arch/safety.ts'
import { isUrl, resolveArchitecture } from './arch/source.ts'
import { ensureTrusted } from './arch/trust.ts'
import { createProject, preflight, setupCommands, SetupError } from './create.ts'
import { detect } from './detect.ts'
import { copyTree } from './files.ts'
import type { Log } from './files.ts'
import { ADD, answersGiven, draftFrom, HELP, ONLY, parseFlags } from './flags.ts'
import type { Action, Flags } from './flags.ts'
import { presetLayers, ROOT, templateValues } from './presets.ts'
import { terminalPrompt } from './prompt.ts'
import { createBanner } from './banner.ts'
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
import type { AnyStep, Chapter, Context, Draft, Prompt } from './questions.ts'
import { runner } from './run.ts'
import type { Run } from './run.ts'
import { architectureStages, progress, stagesFor } from './progress.ts'
import type { Stage } from './progress.ts'
import { brandTerminal, header, logo, recap } from './theme.ts'

const version = () => (JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { version: string }).version

const banner = createBanner(version())
// a terminal that can show the header, and nothing else writing over it
let live = false
// lines printed above the question being asked, and how to print them again
let above = 1
let reprint: (() => void) | undefined

/** The questions, letting go of the header when a list is too long to fit under it. */
const asking: Prompt = {
  ...terminalPrompt,
  select: ((q) => (room(q.options.length), terminalPrompt.select(q))) as Prompt['select'],
  multi: ((q) => (room(q.options.length), terminalPrompt.multi(q))) as Prompt['multi'],
}

/** A list too long for the space under the header gets the whole screen, not a header cut in half. */
function room(options: number) {
  if (!banner.pinned() || banner.fit(options + 4 + above)) return
  clear()
  reprint?.()
}

/** The intro, then the logo: held at the top with the road moving, or plain. */
async function open(asks: boolean, stays: boolean) {
  if (live && asks && !process.env.STACKKIT_NO_INTRO) await banner.intro()
  if (!(live && asks && stays && banner.pin())) console.log(`\n${logo(version(), process.stdout.columns)}\n`)
}

type Menu = { value: Action | 'from-architecture' | 'exit'; label: string; hint?: string }

/** One entry for each thing to do: which parts a project has is asked next, not here. */
// grouped by their first word: what is new, what joins the folder you are in, and your own architectures
const menu = (cwd: string): Menu[] => [
  { value: 'setup-project', label: 'New project', hint: 'full stack or one part' },
  { value: 'setup-cpp', label: 'New C++ project', hint: 'CMake, vcpkg, Catch2' },
  { value: 'from-architecture', label: 'New project from my architecture' },
  ...(existsSync(join(cwd, 'pnpm-workspace.yaml'))
    ? [{ value: 'add' as const, label: 'Add an app to this monorepo', hint: 'backend, web or mobile' }]
    : []),
  { value: 'setup-ai', label: 'Add the AI environment here', hint: 'keeps your files' },
  { value: 'new-architecture', label: 'Create an architecture', hint: 'your stack, your rules' },
  { value: 'exit', label: 'Exit' },
]

const fancy = () => Boolean(process.stdout.isTTY) && process.stdout.getColorDepth() >= 8
const clear = () => process.stdout.write('\u001b[H\u001b[2J')

/** A clean screen for each question: where the person is, and what they have answered. */
const screen = (draft: Draft, notice?: string) => {
  if (!fancy()) return undefined
  return (step: AnyStep | Chapter | 'Review', need?: number) => {
    const pinned = live && banner.pin(need)
    if (!pinned) clear()
    const chapter = typeof step === 'string' ? step : step.chapter
    // under the header, the summary needs every line there is
    if (pinned && chapter === 'Review') return void (above = 0)
    above = 4
    reprint = () => console.log(header(chapter, recap(draft), process.stdout.columns))
    // the summary below the review header already says it all
    console.log(header(chapter, chapter === 'Review' ? '' : recap(draft), process.stdout.columns, !pinned))
    if (notice) log.warn(notice)
    notice = undefined
  }
}

/** The list of stages under the header on a terminal; plain steps elsewhere. */
async function running<T>(flags: Flags, title: string, stages: Stage[], work: (run: Run) => Promise<T>): Promise<T> {
  if (flags.verbose || !fancy()) return work(runner(!flags.verbose && Boolean(process.stdout.isTTY)))
  const top = live && banner.pin(8) ? banner.height() + 1 : undefined
  const ui = progress(title, stages, process.stdout, top ? { top, lit: banner.progress } : undefined)
  try {
    return await work(ui.run)
  } finally {
    ui.end()
    // what follows is longer than the space under the header, and has to stay in the scrollback
    banner.unpin()
  }
}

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
  const draw = screen(draft)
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
    draw?.('Review', summaryLines(draft, ctx).length + 13)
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
          .filter((s) => s.title)
          .map((s) => ({ value: s.key as string, label: s.title })),
        { value: 'back', label: 'Back' },
      ],
    })
    if (key !== 'back') await change(prompt, draft, ctx, key as keyof Draft, draw)
  }
}

async function setup(prompt: Prompt | undefined, flags: Flags, ctx: Context) {
  const draft = draftFrom(flags, ctx.only)
  let answers: Answers | undefined
  if (prompt) {
    // a name from the command line that cannot be used is asked again, not fatal
    const bad = draft.name === undefined ? undefined : nameError(draft.name, ctx.cwd)
    const notice = bad ? `${draft.name}: ${bad}` : undefined
    if (bad) delete draft.name
    await collect(prompt, draft, ctx, screen(draft, notice))
    answers = await review(prompt, draft, ctx)
    if (!answers) return cancel('Nothing was created.')
  } else {
    answers = finalize(draft, ctx)
    note(summaryLines(draft, ctx).join('\n'), 'Summary')
  }
  const problems = preflight(ctx.cwd, answers)
  if (problems.length) throw new SetupError(problems.join('\n'))
  const { git = true, commit = false, install = true, auth, components } = answers
  const stages = stagesFor(planParts(answers), { git, commit, install, auth, components })
  const roots = await running(flags, `Creating ${answers.name}`, stages, (run) => createProject(ctx.cwd, answers, run))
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
    await collect(prompt, draft, ctx, screen(draft))
    answers = await review(prompt, draft, ctx, (a) => addProblems(repo, a))
    if (!answers) return cancel('Nothing was added.')
  } else {
    answers = finalize(draft, ctx)
    note(summaryLines(draft, ctx).join('\n'), 'Summary')
  }

  const part = planParts(answers).map((p) => ({ ...p, dir: `apps/${kind}` }))
  const { install = true, auth, components } = answers
  const stages = stagesFor(part, { git: false, commit: false, install, auth, components })
  const kept = await running(flags, `Adding apps/${kind}`, stages, (run) => addApp(repo, answers, run))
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

/** Flags that only mean something for the built-in stacks. */
const NOT_WITH_ARCH = ['add', 'monorepo', 'auth', 'backend', 'web', 'mobile', 'libs', 'components', 'api-port', 'web-port', 'database'] as const

async function fromArchitecture(prompt: Prompt | undefined, flags: Flags, cwd: string, action: Action | undefined) {
  if (action && action !== 'setup-ai') throw new Invalid(`--arch goes alone or with --setup-ai, not with --${action}.`)
  const refused = NOT_WITH_ARCH.find((f) => flags[f] !== undefined && flags[f] !== false)
  if (refused) throw new Invalid(`--${refused} does not work with your own architecture.`)
  const from = resolveArchitecture(flags.arch!, cwd)
  // from here on only the copy is read: the folder may change while the person reads
  const copy = snapshot(from.dir)
  try {
    await useArchitecture(prompt, flags, cwd, action, loadArchitecture(copy), from)
  } finally {
    rmSync(copy, { recursive: true, force: true })
  }
}

async function useArchitecture(prompt: Prompt | undefined, flags: Flags, cwd: string, action: Action | undefined,
  arch: Architecture, from: { source: string; commit?: string }) {
  const draft = draftFrom(flags)
  // fetched before the question, so that what they are allowed to do is in front of the person who answers it
  const skills = fetchPinned(arch.skills)
  if (!(await ensureTrusted(arch, from, { prompt, trust: flags.trust, skills }))) return cancel('Nothing was written.')

  const toolStep = STEPS.find((s) => s.key === 'tools')!
  const allTools = toolStep.fallback(draft, { cwd })
  const tools = draft.tools ?? (prompt ? await toolStep.ask(prompt, draft, allTools, { cwd }) : [...TOOLS])

  if (action === 'setup-ai') {
    if (prompt && !(await prompt.confirm({ message: `Write the AI environment into ${cwd}?`, initial: true }))) {
      return cancel('Nothing was written.')
    }
    const written = addEnvironment(cwd, arch, { tools }, skills)
    log.success(`Wrote ${written.written.length} files.`)
    if (written.skipped.length) note(written.skipped.join('\n'), 'Kept your existing files')
    note(checkReport(cwd), 'Architecture check (your code was not changed)')
    return outro(`AI environment ready for ${tools.map((t) => TOOL_LABELS[t]).join(', ')}.`)
  }

  let name = draft.name
  if (!name && prompt) name = await prompt.text({ message: 'Project name', validate: (value) => nameError(value, cwd) })
  if (!name) throw new Invalid('Give the project a name with --name.')
  const { git, commit, install } = draft
  const stages = architectureStages(arch.setup.length, { git: git ?? true, commit: commit ?? false, install: install ?? true })
  const root = await running(flags, `Creating ${name}`, stages, (run) =>
    createFromArchitecture(cwd, arch, { name, tools, git, commit, install }, run, skills),
  )
  if (!existsSync(join(arch.dir, 'github'))) {
    log.warn("CI runs only the rule checks: add your language's gate to .github/workflows/ci.yml.")
  }
  const later = install === false ? laterSteps(arch, name) : []
  note([`cd ${name}`, ...later].join('\n'), 'Next')
  outro(`${styleText('green', 'Ready:')} ${root}`)
}

/** Nothing is pinned without a tick, or without being named in --pick. */
async function archSkills(prompt: Prompt | undefined, flags: Flags, words: string[], cwd: string) {
  const ref = flags['arch-skills']!
  if (isUrl(ref)) throw new Invalid('--arch-skills edits the folder: clone it, then name the path.')
  const { dir } = resolveArchitecture(ref, cwd)
  if (!existsSync(join(dir, 'architecture.json'))) throw new Invalid(`${dir} has no architecture.json.`)
  const pinWith = (fetch: (source: string, name: string) => Fetched) => ({ source, name }: { source: string; name: string }) => {
    const { commit, sha256, license } = fetch(source, name)
    return { skill: { source, name, commit, sha256 }, license }
  }

  if (flags.pick !== undefined) {
    const entries = flags.pick.split(',').map((entry) => {
      const [, source, name] = /^\s*([^@\s]+\/[^@\s]+)@([a-z0-9][a-z0-9-]*)\s*$/.exec(entry) ?? []
      if (!source || !name) throw new Invalid('--pick takes owner/repo@skill, separated by commas.')
      return { source, name }
    })
    const picked = withRepos((fetch) => entries.map(pinWith(fetch)))
    addSkills(dir, picked.map((p) => p.skill))
    return console.log(picked.map((p) => `Added ${p.skill.source}@${p.skill.name}, licence ${p.license}`).join('\n'))
  }

  if (!words.length) throw new Invalid('Say what to search for: stackkit --arch-skills <name> <words...>')
  const results = (await searchSkills(words)).slice(0, 15)
  if (!results.length) return console.log('No skill found.')
  const fetched = withRepos((fetch) => results.map((found) => {
    const pin = pinWith(fetch)
    const line = `${found.source}@${found.name}  ${found.installs} installs`
    try {
      const { skill, license } = pin(found)
      return { skill, line: `${line}, licence ${license}` }
    } catch (error) {
      if (!(error instanceof SetupError)) throw error
      return { skill: undefined, line: `${line}, unavailable` }
    }
  }))
  if (!prompt) {
    console.log(fetched.map((f) => f.line).join('\n'))
    return console.log('Nothing was added. Name the ones you want with --pick owner/repo@skill.')
  }
  const unavailable = fetched.filter((f) => !f.skill)
  if (unavailable.length) log.warn(unavailable.map((f) => f.line).join('\n'))
  const options = fetched.flatMap((f) => (f.skill ? [{ value: `${f.skill.source}@${f.skill.name}`, label: f.line }] : []))
  if (!options.length) return
  const ticked = await prompt.multi({ message: 'Which skills?', options, initial: [], required: false })
  const skills = fetched.flatMap((f) => (f.skill && ticked.includes(`${f.skill.source}@${f.skill.name}`) ? [f.skill] : []))
  if (skills.length) addSkills(dir, skills)
  log.success(skills.length ? `Added ${skills.length} to ${dir}.` : 'Nothing was added.')
}

function createArchitecture(name: string) {
  const dir = newArchitecture(name)
  console.log(`Created ${dir}
Write your rules in notes.md, open the folder with your AI tool and ask it to draft the architecture.
Then: stackkit --check-architecture ${name}`)
}

/** The menu's way to --arch: one of the saved folders, or somewhere else. */
async function pickArchitecture(prompt: Prompt) {
  const saved = savedArchitectures()
  const picked = saved.length
    ? await prompt.select({
        message: 'Which architecture?',
        options: [...saved.map((name) => ({ value: name, label: name })), { value: '', label: 'A path or a git URL' }],
      })
    : ''
  return picked || prompt.text({ message: 'Path or git URL of the architecture' })
}

/** For people and agents alike: plain lines, and an exit code. Nothing from the folder runs. */
function check(ref: string, cwd: string) {
  const { problems, arch } = validateArchitecture(resolveArchitecture(ref, cwd).dir)
  if (arch) return console.log(`${arch.name} is valid`)
  console.error(problems.join('\n'))
  process.exitCode = 1
}

export async function main(args = process.argv.slice(2), cwd = process.cwd()) {
  try {
    const { values: flags, action: named, words } = parseFlags(args)
    if (flags.help) return console.log(HELP)
    if (flags.version) return console.log(version())
    if (named === 'check-architecture') return check(flags['check-architecture']!, cwd)

    const prompt = process.stdin.isTTY && process.stdout.isTTY && !flags.yes ? asking : undefined
    if (named === 'arch-skills') return await archSkills(prompt, flags, words, cwd)
    if (named === 'new-architecture') return createArchitecture(flags['new-architecture']!)
    let action = named ?? (answersGiven(flags) ? 'setup-project' : undefined)
    if (!action && !prompt) return console.log(HELP)
    if (!prompt && !flags.yes) throw new Invalid('Not a terminal, so nothing can be asked: add --yes.')

    brandTerminal()
    live = fancy() && !flags.verbose
    await open(Boolean(prompt), flags.arch === undefined && action !== 'setup-ai')
    if (!action) {
      const picked = await prompt!.select({ message: 'What do you want to do?', options: menu(cwd) })
      // only the two that create a project stay under the header: the others print long reports
      if (!['setup-project', 'setup-cpp', 'add'].includes(picked)) banner.unpin()
      if (picked === 'exit') return outro('Bye.')
      if (picked === 'new-architecture') {
        createArchitecture(await prompt!.text({ message: 'Name of the architecture' }))
        return outro('Done.')
      }
      if (picked === 'from-architecture') flags.arch = await pickArchitecture(prompt!)
      else action = picked
    }
    if (flags.arch !== undefined) await fromArchitecture(prompt, flags, cwd, named)
    else if (flags.trust) throw new Invalid('--trust goes with --arch.')
    else if (action === 'add') await add(prompt, flags, cwd)
    else if (action === 'setup-ai') await setupAi(prompt, flags, cwd)
    else await setup(prompt, flags, { cwd, only: ONLY[action] })
  } catch (error) {
    banner.unpin()
    if (error instanceof Cancelled) cancel('Cancelled.')
    else if (error instanceof SetupError || error instanceof Invalid) log.error(error.message)
    else throw error
    process.exitCode = 1
  }
}
