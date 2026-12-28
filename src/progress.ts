// What is being done, what is done and how long it takes, under the road.
import { styleText } from 'node:util'

import type { Part } from './answers.ts'
import { setupCommands } from './create.ts'
import { loadPreset } from './presets.ts'
import { KIND_LABELS } from './questions.ts'
import { execute, failure } from './run.ts'
import type { Run } from './run.ts'

export type Stage = { title: string; note?: string; match: RegExp }

type Options = { git: boolean; commit: boolean; install: boolean; auth?: boolean; components?: string[] }

/** One stage for each thing the person would recognise; the commands behind it show under the list. */
export function stagesFor(parts: Part[], options: Options) {
  const { git, commit, install, auth = false, components = [] } = options
  return [...new Set(parts.map((p) => p.repo))].flatMap((repo, _, repos) => {
    const own = parts.filter((p) => p.repo === repo)
    const presets = own.map((p) => loadPreset(p.preset))
    const node = own.some((p, i) => presets[i]!.language === 'typescript' || p.dir !== '.')
    const late = own.some((p) => setupCommands(p, { auth, components } as never).length)
    const where = repos.length > 1 ? repo : undefined
    const stage = (title: string, match: RegExp, note = where): Stage => ({ title, match, note })
    return [
      ...own.flatMap((p, i) =>
        presets[i]!.generator.length
          ? [stage(`Create ${KIND_LABELS[p.kind].toLowerCase()}`, new RegExp(`^Generate ${p.kind} `), presets[i]!.label)]
          : [],
      ),
      ...(git ? [stage('Git repository', /^(Start a git|Turn on the git)/)] : []),
      ...(install && node ? [stage('Install packages', /^Install packages$/)] : []),
      ...(install && late ? [stage('Finish the setup', /^(Build the contracts|Set up |Install pinned)/)] : []),
      ...(install && node ? [stage('Format', /^Format$/)] : []),
      ...(install ? [stage('Check', /^Check /)] : []),
      ...(git && commit ? [stage('First commit', /^(Commit|First commit)$/)] : []),
    ]
  })
}

/** A project from the person's own architecture: its commands are its own, the stages are not. */
export const architectureStages = (setup: number, { git, commit, install }: Options): Stage[] => [
  ...(git ? [{ title: 'Git repository', match: /^(Start a git|Turn on the git)/ }] : []),
  ...(install && setup ? [{ title: 'Set up', match: /^Set up: / }] : []),
  ...(install ? [{ title: 'Check', match: /^Check / }] : []),
  ...(git && commit ? [{ title: 'First commit', match: /^(Commit|First commit)$/ }] : []),
]

/** What the screen needs from a terminal. */
export type Terminal = { columns: number; rows: number; getColorDepth(): number; write(chunk: string): unknown }

const SPINNER = [...'⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏']
const clock = (ms: number) => {
  const s = Math.floor(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** `pinned` is the header above: where the list starts, and its lane to light. */
export function progress(title: string, stages: Stage[], out: Terminal = process.stdout,
  pinned?: { top: number; lit: (done: number) => void }) {
  const home = `\u001b[${pinned?.top ?? 1};1H`
  const started = Date.now()
  const took: (number | undefined)[] = []
  let current = -1
  let since = started
  let detail = ''
  let failed = false
  let over = false
  let t = 0
  const fit = (text: string) => (text.length > out.columns - 4 ? `${text.slice(0, out.columns - 5)}…` : text)
  const width = Math.max(1, ...stages.map((s) => s.title.length))

  const row = (stage: Stage, i: number) => {
    const text = fit(`${stage.title.padEnd(width)}  ${stage.note ?? ''}`)
    const time = took[i] === undefined ? '' : styleText('dim', `  ${clock(took[i]!)}`)
    if (failed && i === current) return `${styleText('red', '✖')}  ${text}`
    if (took[i] !== undefined) return `${styleText('green', '✔')}  ${text}${time}`
    if (i === current && !over) return `${styleText('green', SPINNER[t % SPINNER.length]!)}  ${styleText('bold', text)}  ${styleText('dim', clock(Date.now() - since))}`
    return styleText('dim', `○  ${text}`)
  }

  const render = () => {
    const done = took.filter((ms) => ms !== undefined).length
    const count = `${done} of ${stages.length}  ${clock(Date.now() - started)}`
    const head = ['', `${styleText('bold', fit(title))}  ${styleText('dim', count)}`, '']
    pinned?.lit(done / stages.length)
    // a list taller than the screen cannot be redrawn: keep the part around the current stage
    const room = Math.max(3, out.rows - (pinned?.top ?? 1) - head.length - 2)
    const from = over ? 0 : Math.max(0, Math.min(current - 1, stages.length - room))
    const list = stages.map(row).slice(from, over ? undefined : from + room)
    const lines = [...head, ...list, ...(over || !detail ? [] : [`   ${styleText('dim', fit(detail))}`])]
    // drawn over the same lines each time, so keys pressed meanwhile cannot push it out of place
    out.write(over ? `${lines.join('\n')}\n` : `${home}${lines.join('\u001b[K\n')}\u001b[K\u001b[J`)
  }

  const show = () => out.write(`${pinned ? `${home}\u001b[J` : '\u001b[?1049l'}\u001b[?25h`)
  // Ctrl-C leaves the list, so it shows where the work stopped
  const interrupt = () => {
    failed = true
    end()
    process.exit(130)
  }
  out.write(pinned ? '\u001b[?25l' : '\u001b[?1049h\u001b[?25l\u001b[2J')
  process.once('SIGINT', interrupt)
  const timer = setInterval(() => {
    t++
    render()
  }, 1000 / 20)
  render()

  const finish = () => {
    if (current >= 0 && !failed) took[current] ??= Date.now() - since
  }
  const run: Run = async (label, argv, cwd) => {
    const next = stages.findIndex((s, i) => i >= Math.max(current, 0) && s.match.test(label))
    if (next >= 0 && next !== current) {
      finish()
      current = next
      since = Date.now()
    }
    detail = label
    render()
    const result = await execute(argv, cwd, true)
    if (result.code !== 0) {
      failed = true
      throw failure(label, argv, cwd, result.tail)
    }
  }
  /** Stops the animation and leaves the list, with the times, on the screen. */
  const end = () => {
    if (over) return
    clearInterval(timer)
    process.off('SIGINT', interrupt)
    finish()
    over = true
    show()
    render()
  }
  return { run, end }
}
