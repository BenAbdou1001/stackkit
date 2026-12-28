// The questions as data: one list drives the prompts, the flags' defaults, the summary and "change an answer".
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

import { PRESETS, TOOLS, validName } from './answers.ts'
import type { Answers, Kind, PresetId, Tool } from './answers.ts'
import { loadPreset } from './presets.ts'
import type { Preset } from './presets.ts'

export type Choice<T extends string> = { value: T; label: string; hint?: string }

/** What the questions need from a terminal. The real one is in prompt.ts; tests pass their own. */
export type Prompt = {
  text(q: { message: string; initial?: string; validate?: (value: string) => string | undefined }): Promise<string>
  select<T extends string>(q: { message: string; options: Choice<T>[]; initial?: T }): Promise<T>
  multi<T extends string>(q: { message: string; options: Choice<T>[]; initial?: T[]; required?: boolean }): Promise<T[]>
  confirm(q: { message: string; initial: boolean }): Promise<boolean>
}

export class Cancelled extends Error {}
/** An answer that cannot be used, from a flag or a missing one. */
export class Invalid extends Error {}

export type Draft = Partial<Answers> & {
  kinds?: Kind[]
  api?: PresetId
  web?: PresetId
  mobile?: PresetId
  advanced?: boolean
  /** Recommended takes the defaults for every detail; custom asks them. */
  mode?: 'recommended' | 'custom'
}

/** `only` is the part fixed by --setup-backend, --setup-frontend or --setup-mobile. */
export type Context = { cwd: string; only?: Kind; add?: boolean }

export const KINDS = ['api', 'web', 'mobile'] as const
export const KIND_LABELS: Record<Kind, string> = { api: 'Backend', web: 'Web front end', mobile: 'Mobile app', native: 'C++', custom: 'Your architecture' }
export const STACK_DEFAULTS: Record<Kind, PresetId> = { api: 'api-nestjs', web: 'web-tanstack-start', mobile: 'mobile-expo', native: 'cpp', custom: 'custom' }
export const TOOL_LABELS: Record<Tool, string> = {
  claude: 'Claude Code',
  opencode: 'OpenCode',
  cursor: 'Cursor',
  codex: 'Codex',
}

export const stacksOf = (kind: Kind): Choice<PresetId>[] =>
  (Object.keys(PRESETS) as PresetId[])
    .filter((id) => PRESETS[id].kind === kind)
    .map((id) => ({ value: id, label: PRESETS[id].label }))

const kindsOf = (d: Draft, ctx: Context): Kind[] => (ctx.only ? [ctx.only] : (d.kinds ?? []))
const has = (kind: Kind) => (d: Draft, ctx: Context) => kindsOf(d, ctx).includes(kind)
const presetIds = (d: Draft, ctx: Context) =>
  ctx.only === 'native'
    ? [STACK_DEFAULTS.native]
    : KINDS.filter((k) => kindsOf(d, ctx).includes(k)).map((k) => d[k] ?? STACK_DEFAULTS[k])
const chosen = (d: Draft, ctx: Context): Preset[] => presetIds(d, ctx).map(loadPreset)

/** The libraries that can still be left out: authentication keeps the ones its screens use. */
function optionalLibs(d: Draft, ctx: Context): Choice<string>[] {
  const all = new Map<string, Choice<string>>()
  for (const preset of chosen(d, ctx)) {
    const forced = d.auth ? (preset.authLibs ?? []) : []
    for (const [value, { label, hint }] of Object.entries(preset.optional ?? {})) {
      if (!forced.includes(value)) all.set(value, { value, label, hint })
    }
  }
  return [...all.values()]
}

const componentsOf = (d: Draft, ctx: Context) => chosen(d, ctx).flatMap((p) => p.components ?? [])
const defaultPort = (d: Draft) => (loadPreset(d.api ?? STACK_DEFAULTS.api).port ?? 4000)

export const portError = (value: string) =>
  /^\d+$/.test(value) && Number(value) >= 1024 && Number(value) <= 65535 ? undefined : 'A port from 1024 to 65535'
export const databaseError = (value: string) =>
  /^[a-z][a-z0-9_]{0,62}$/.test(value) ? undefined : 'Lowercase letters, digits and underscores, starting with a letter'
export function nameError(value: string, cwd: string) {
  if (!validName(value)) return '3 to 50 lowercase letters, digits and hyphens, starting with a letter'
  const path = join(cwd, value)
  return existsSync(path) && readdirSync(path).length ? `${path} exists and is not empty` : undefined
}

export type Chapter = 'Project' | 'Features' | 'AI & delivery'

type Step<K extends keyof Draft> = {
  key: K
  title: string
  chapter: Chapter
  /** Not asked on the recommended way. */
  detail?: boolean
  /** Asked only after "change ports, database or git?", but always listed under "change an answer". */
  advanced?: boolean
  when?: (d: Draft, ctx: Context) => boolean
  fallback: (d: Draft, ctx: Context) => NonNullable<Draft[K]>
  ask: (p: Prompt, d: Draft, initial: NonNullable<Draft[K]>, ctx: Context) => Promise<NonNullable<Draft[K]>>
  show: (value: NonNullable<Draft[K]>, d: Draft) => string
}
export type AnyStep = Step<any>
const step = <K extends keyof Draft>(s: Step<K>) => s as AnyStep

const yesNo = (value: boolean) => (value ? 'yes' : 'no')
const list = (values: readonly string[]) => values.join(', ') || 'none'

const SHAPES: { value: string; label: string; hint?: string; kinds?: Kind[] }[] = [
  { value: 'full', label: 'Full stack', hint: 'backend, web and mobile', kinds: ['api', 'web', 'mobile'] },
  { value: 'api-web', label: 'Backend + web', kinds: ['api', 'web'] },
  { value: 'api', label: 'Backend only', kinds: ['api'] },
  { value: 'web', label: 'Web front end only', kinds: ['web'] },
  { value: 'mobile', label: 'Mobile app only', kinds: ['mobile'] },
  { value: 'pick', label: 'Let me pick the parts' },
]

const stackStep = (kind: Kind, message: string) =>
  step({
    key: kind,
    chapter: 'Project',
    title: KIND_LABELS[kind],
    when: (d, ctx) => has(kind)(d, ctx) && stacksOf(kind).length > 1,
    fallback: () => STACK_DEFAULTS[kind],
    ask: (p, _, initial) => p.select({ message, options: stacksOf(kind), initial }),
    show: (value) => PRESETS[value as PresetId].label,
  })

export const STEPS: AnyStep[] = [
  step({
    key: 'name',
    chapter: 'Project',
    title: 'Name',
    fallback: () => {
      throw new Invalid('Missing --name.')
    },
    ask: (p, _, initial, ctx) =>
      p.text({ message: 'Project name', initial, validate: (value) => nameError(value, ctx.cwd) }),
    show: (value) => value,
  }),
  step({
    key: 'kinds',
    chapter: 'Project',
    title: 'Parts',
    when: (_, ctx) => !ctx.only,
    fallback: () => {
      throw new Invalid('Say what to build with --backend, --web or --mobile.')
    },
    ask: async (p, _, initial) => {
      const same = (kinds?: Kind[]) => kinds?.join() === initial?.join()
      const shape = await p.select({
        message: 'What are you building?',
        options: SHAPES,
        initial: initial?.length ? (SHAPES.find((s) => same(s.kinds))?.value ?? 'pick') : 'full',
      })
      const fixed = SHAPES.find((s) => s.value === shape)?.kinds
      if (fixed) return fixed
      const picked = await p.multi({
        message: 'Which parts?',
        options: KINDS.map((value) => ({ value, label: KIND_LABELS[value] })),
        initial,
        required: true,
      })
      return KINDS.filter((k) => picked.includes(k))
    },
    show: (value) => (value as Kind[]).map((k) => KIND_LABELS[k]).join(', '),
  }),
  stackStep('api', 'Which backend?'),
  stackStep('web', 'Which web stack?'),
  stackStep('mobile', 'Which mobile stack?'),
  step({
    key: 'mode',
    chapter: 'Project',
    title: '',
    // nothing to choose between when adding an app, or when flags already gave every detail
    when: (d, ctx) => !ctx.add && unanswered(d, ctx, (s) => Boolean(s.detail) && s.key !== 'advanced'),
    fallback: () => 'recommended',
    ask: (p, _, initial) =>
      p.select({
        message: 'The rest of the setup',
        options: [
          { value: 'recommended' as const, label: 'Recommended', hint: 'every library and AI tool, git, checked' },
          { value: 'custom' as const, label: 'Customise', hint: 'monorepo, libraries, AI tools, ports, git' },
        ],
        initial,
      }),
    show: (value) => value,
  }),
  step({
    key: 'monorepo',
    chapter: 'Project',
    detail: true,
    title: 'Monorepo',
    when: (_, ctx) => !ctx.only,
    fallback: (d, ctx) => kindsOf(d, ctx).length > 1,
    ask: (p, _, initial) => p.confirm({ message: 'One monorepo (pnpm + Turborepo)?', initial }),
    show: yesNo,
  }),
  step({
    key: 'auth',
    chapter: 'Features',
    title: 'Authentication',
    when: (_, ctx) => ctx.only !== 'native',
    fallback: () => false,
    ask: (p, _, initial) => p.confirm({ message: 'Include authentication (email and Google)?', initial }),
    show: yesNo,
  }),
  step({
    key: 'libs',
    chapter: 'Features',
    detail: true,
    title: 'Libraries',
    when: (d, ctx) => optionalLibs(d, ctx).length > 0,
    fallback: (d, ctx) => optionalLibs(d, ctx).map((o) => o.value),
    ask: (p, d, initial, ctx) =>
      p.multi({
        message: `Libraries to include (space toggles)${d.auth ? ', besides what sign-in needs' : ''}`,
        options: optionalLibs(d, ctx),
        initial,
        required: false,
      }),
    show: (value) => list(value),
  }),
  step({
    key: 'components',
    chapter: 'Features',
    detail: true,
    title: 'UI components',
    when: (d, ctx) => componentsOf(d, ctx).length > 0,
    fallback: () => [],
    ask: (p, d, initial, ctx) =>
      p.multi({
        message: 'Extra shadcn components? (button, input, label, skeleton and toasts are always there)',
        options: componentsOf(d, ctx).map((value) => ({ value, label: value })),
        initial,
        required: false,
      }),
    show: (value) => list(value),
  }),
  step({
    key: 'tools',
    chapter: 'AI & delivery',
    detail: true,
    title: 'AI tools',
    fallback: () => [...TOOLS],
    ask: (p, _, initial) =>
      p.multi({
        message: 'Which AI tools?',
        options: TOOLS.map((value) => ({ value, label: TOOL_LABELS[value] })),
        initial,
        required: true,
      }),
    show: (value) => (value as Tool[]).map((t) => TOOL_LABELS[t]).join(', '),
  }),
  step({
    key: 'advanced',
    chapter: 'AI & delivery',
    detail: true,
    title: '',
    when: (d, ctx) => unanswered(d, ctx, (s) => Boolean(s.advanced)),
    fallback: () => false,
    ask: (p, _, __, ctx) =>
      p.confirm({
        message:
          ctx.only === 'native'
            ? 'Change git or install steps?'
            : `Change ports, database name or ${ctx.add ? 'install' : 'git'} steps?`,
        initial: false,
      }),
    show: yesNo,
  }),
  step({
    key: 'apiPort',
    chapter: 'AI & delivery',
    detail: true,
    title: 'API port',
    advanced: true,
    when: has('api'),
    fallback: defaultPort,
    ask: async (p, _, initial) =>
      Number(await p.text({ message: 'API port', initial: String(initial), validate: portError })),
    show: (value) => String(value),
  }),
  step({
    key: 'webPort',
    chapter: 'AI & delivery',
    detail: true,
    title: 'Web port',
    advanced: true,
    when: has('web'),
    fallback: () => 3000,
    ask: async (p, d, initial) =>
      Number(
        await p.text({
          message: 'Web port',
          initial: String(initial),
          validate: (value) =>
            portError(value) ??
            (Number(value) === (d.apiPort ?? defaultPort(d)) ? 'The API already uses this port' : undefined),
        }),
      ),
    show: (value) => String(value),
  }),
  step({
    key: 'database',
    chapter: 'AI & delivery',
    detail: true,
    title: 'Database',
    advanced: true,
    when: has('api'),
    fallback: () => 'app',
    ask: (p, _, initial) => p.text({ message: 'Database name', initial, validate: databaseError }),
    show: (value) => value,
  }),
  step({
    key: 'git',
    chapter: 'AI & delivery',
    detail: true,
    title: 'Git repository',
    advanced: true,
    fallback: () => true,
    ask: (p, _, initial) => p.confirm({ message: 'Start a git repository?', initial }),
    show: yesNo,
  }),
  step({
    key: 'commit',
    chapter: 'AI & delivery',
    detail: true,
    title: 'First commit',
    advanced: true,
    when: (d) => d.git !== false,
    fallback: () => false,
    ask: (p, _, initial) => p.confirm({ message: 'Make the first commit?', initial }),
    show: yesNo,
  }),
  step({
    key: 'install',
    chapter: 'AI & delivery',
    detail: true,
    title: 'Install and check',
    advanced: true,
    fallback: () => true,
    ask: (p, _, initial) => p.confirm({ message: 'Install packages and run the checks?', initial }),
    show: yesNo,
  }),
]

// what an existing monorepo has already settled
const SETTLED = ['name', 'tools', 'git', 'commit']
const unanswered = (d: Draft, ctx: Context, match: (s: AnyStep) => boolean): boolean =>
  STEPS.some((s) => match(s) && (s.when?.(d, ctx) ?? true) && d[s.key as keyof Draft] === undefined)

export const visible = (d: Draft, ctx: Context) =>
  STEPS.filter((s) => (s.when?.(d, ctx) ?? true) && !(ctx.add && SETTLED.includes(s.key)))

/** Asks every visible question the draft does not answer yet. `before` draws the screen for each. */
export async function collect(prompt: Prompt, draft: Draft, ctx: Context, before?: (step: AnyStep) => void) {
  for (const s of STEPS) {
    const skipped = (s.advanced && !draft.advanced) || (s.detail && draft.mode === 'recommended')
    if (skipped || !(s.when?.(draft, ctx) ?? true) || draft[s.key as keyof Draft] !== undefined) continue
    before?.(s)
    Object.assign(draft, { [s.key]: await s.ask(prompt, draft, safeFallback(s, draft, ctx), ctx) })
  }
  return draft
}

/** The default to start a prompt from; the required questions have none. */
function safeFallback(s: AnyStep, draft: Draft, ctx: Context) {
  return s.key === 'name' || s.key === 'kinds' ? undefined : s.fallback(draft, ctx)
}

export async function change(prompt: Prompt, draft: Draft, ctx: Context, key: keyof Draft, before?: (step: AnyStep) => void) {
  const s = STEPS.find((x) => x.key === key)!
  before?.(s)
  const current = draft[key] ?? safeFallback(s, draft, ctx)
  Object.assign(draft, { [key]: await s.ask(prompt, draft, current, ctx) })
  // a new part or library brings questions of its own
  await collect(prompt, draft, ctx, before)
}

export const summaryLines = (draft: Draft, ctx: Context) => {
  const rows = visible(draft, ctx).filter((s) => s.title)
  const width = Math.max(...rows.map((s) => s.title.length))
  return rows.map((s) => `${s.title.padEnd(width)}  ${s.show((draft[s.key as keyof Draft] ?? s.fallback(draft, ctx)) as never, draft)}`)
}

/** The draft with every default applied; refuses what cannot work together. */
export function finalize(draft: Draft, ctx: Context): Answers {
  const value = <T>(key: keyof Draft): T => {
    const s = STEPS.find((x) => x.key === key)!
    return (draft[key] ?? s.fallback(draft, ctx)) as T
  }
  const name = value<string>('name')
  const bad = ctx.add ? undefined : nameError(name, ctx.cwd)
  if (bad) throw new Invalid(`${name}: ${bad}`)
  if (!kindsOf(draft, ctx).length) value('kinds')

  const presets = presetIds(draft, ctx)
  const auth = value<boolean>('auth')
  const offered = [...new Set(chosen(draft, ctx).flatMap((p) => Object.keys(p.optional ?? {})))]
  const forced = auth ? chosen(draft, ctx).flatMap((p) => p.authLibs ?? []) : []
  const wanted = draft.libs ?? offered
  const unknownLib = draft.libs?.find((lib) => !offered.includes(lib))
  if (unknownLib) throw new Invalid(`No library "${unknownLib}" in these stacks. Choose from: ${list(offered)}.`)
  const components = draft.components ?? []
  const unknown = components.find((c) => !componentsOf(draft, ctx).includes(c))
  if (unknown) throw new Invalid(`No component "${unknown}". Choose from: ${list(componentsOf(draft, ctx))}.`)

  const apiPort = draft.apiPort ?? defaultPort(draft)
  const webPort = draft.webPort ?? 3000
  if (has('api')(draft, ctx) && has('web')(draft, ctx) && apiPort === webPort) {
    throw new Invalid(`The API and the web app cannot both use port ${apiPort}.`)
  }
  const git = value<boolean>('git')
  return {
    name,
    monorepo: ctx.add ? true : ctx.only ? false : value<boolean>('monorepo'),
    presets,
    auth,
    tools: value<Tool[]>('tools'),
    libs: offered.filter((lib) => wanted.includes(lib) || forced.includes(lib)),
    components,
    apiPort,
    webPort,
    database: value<string>('database'),
    git,
    commit: git && value<boolean>('commit'),
    install: value<boolean>('install'),
  }
}
