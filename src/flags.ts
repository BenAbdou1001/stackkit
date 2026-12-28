// Command line → an action and the answers it already gives.
import { parseArgs } from 'node:util'

import { TOOLS } from './answers.ts'
import type { Kind, PresetId, Tool } from './answers.ts'
import { databaseError, Invalid, KINDS, portError } from './questions.ts'
import type { Draft } from './questions.ts'

export const ACTIONS = ['setup-project', 'setup-backend', 'setup-frontend', 'setup-mobile', 'setup-cpp', 'setup-ai', 'add', 'check-architecture', 'arch-skills', 'new-architecture'] as const
/** What `--add` takes. */
export const ADD: Record<string, Kind> = { backend: 'api', web: 'web', mobile: 'mobile' }
export type Action = (typeof ACTIONS)[number]
export const ONLY: Record<Action, Kind | undefined> = {
  'setup-project': undefined,
  'setup-backend': 'api',
  'setup-frontend': 'web',
  'setup-mobile': 'mobile',
  'setup-cpp': 'native',
  'setup-ai': undefined,
  add: undefined,
  'check-architecture': undefined,
  'arch-skills': undefined,
  'new-architecture': undefined,
}

/** What the person types for each stack. */
const STACKS: Record<(typeof KINDS)[number], Record<string, PresetId>> = {
  api: { nestjs: 'api-nestjs', laravel: 'api-laravel' },
  web: { start: 'web-tanstack-start', 'tanstack-start': 'web-tanstack-start', vite: 'web-vite-react' },
  mobile: { expo: 'mobile-expo' },
}
const STACK_FLAGS: Record<(typeof KINDS)[number], 'backend' | 'web' | 'mobile'> = { api: 'backend', web: 'web', mobile: 'mobile' }

const flag = { type: 'boolean' } as const
const value = { type: 'string' } as const
const OPTIONS = {
  help: { type: 'boolean', short: 'h' },
  version: { type: 'boolean', short: 'v' },
  yes: { type: 'boolean', short: 'y' },
  verbose: flag,
  'setup-project': flag,
  'setup-backend': flag,
  'setup-frontend': flag,
  'setup-mobile': flag,
  'setup-cpp': flag,
  'setup-ai': flag,
  add: value,
  'check-architecture': value,
  arch: value,
  trust: flag,
  'arch-skills': value,
  'new-architecture': value,
  pick: value,
  name: value,
  backend: value,
  web: value,
  mobile: value,
  monorepo: flag,
  auth: flag,
  libs: value,
  components: value,
  tools: value,
  'api-port': value,
  'web-port': value,
  database: value,
  git: flag,
  commit: flag,
  install: flag,
} as const

export const HELP = `Usage: stackkit [action] [options]

Actions (none: a menu)
  --setup-project     backend, web and mobile in any mix
  --setup-backend     one backend
  --setup-frontend    one web front end
  --setup-mobile      one mobile app
  --setup-cpp         one C++ project: libs/, apps/, CMake, vcpkg, Catch2
  --setup-ai          add the AI environment to the current folder
  --add <part>        backend | web | mobile, into the monorepo of the current folder

Your own architecture
  --new-architecture <name>          create its folder, with a drafting skill for your AI tool
  --arch <name|path|git URL> --name <name>   create a project from it
  --setup-ai --arch <name|path|git URL>      add its AI environment to the current folder
  --check-architecture <name|path>   list what is wrong with it
  --arch-skills <name|path> <words...>   find skills on skills.sh and pin the ones you tick
  --pick <owner/repo@skill,...>      pin these, without being asked
  --trust                            agree to it without being asked

Answers (anything left out is asked)
  --name <name>       project name
  --backend <stack>   nestjs | laravel | none
  --web <stack>       start | vite | none
  --mobile <stack>    expo | none
  --monorepo          --no-monorepo
  --auth              --no-auth
  --libs <list>       form,table,zustand,date-fns | all | none
  --components <list> extra shadcn components, e.g. dialog,table | none
  --tools <list>      ${TOOLS.join(',')} | all
  --api-port <port>   --web-port <port>
  --database <name>
  --git  --commit  --install     each takes --no-… too

Other
  -y, --yes           ask nothing, use defaults for the rest
  --verbose           show the output of every step
  -h, --help          -v, --version

Example
  stackkit --setup-project --name shop --backend nestjs --web start --auth --yes`

const split = (text: string) =>
  text === 'none' ? [] : [...new Set(text.split(',').map((s) => s.trim()).filter(Boolean))]

export function parseFlags(args: string[]) {
  let values
  let words: string[]
  try {
    ;({ values, positionals: words } = parseArgs({ args, options: OPTIONS, allowNegative: true, allowPositionals: true, strict: true }))
  } catch (error) {
    throw new Invalid(`${(error as Error).message.split('. ')[0]}. Run stackkit --help.`)
  }
  const actions = ACTIONS.filter((a) => values[a] !== undefined)
  if (words.length && values['arch-skills'] === undefined) throw new Invalid(`Unexpected "${words[0]}". Run stackkit --help.`)
  if (values.pick !== undefined && values['arch-skills'] === undefined) throw new Invalid('--pick goes with --arch-skills.')
  if (actions.length > 1) throw new Invalid(`Pick one action, not ${actions.map((a) => `--${a}`).join(' and ')}.`)
  if (values.add !== undefined) {
    if (!ADD[values.add]) throw new Invalid(`--add takes ${Object.keys(ADD).join(', ')}, not "${values.add}".`)
    const fixed = (['name', 'monorepo', 'tools', 'git', 'commit'] as const).find((f) => values[f] !== undefined)
    if (fixed) throw new Invalid(`--${fixed} does not belong to --add: the monorepo already has it.`)
  }
  return { values, action: actions[0], words }
}

export type Flags = ReturnType<typeof parseFlags>['values']

/** The answers the flags give. Stacks named on the command line are the whole list of parts. */
export function draftFrom(flags: Flags, only?: Kind): Draft {
  const draft: Draft = {}
  const kinds: Kind[] = []
  let named = false
  for (const kind of KINDS) {
    const name = STACK_FLAGS[kind]
    const typed = flags[name]
    if (typed === undefined) continue
    named = true
    if (typed === 'none') continue
    const preset = STACKS[kind][typed]
    if (!preset) throw new Invalid(`--${name} takes ${Object.keys(STACKS[kind]).join(', ')} or none, not "${typed}".`)
    if (only && only !== kind) throw new Invalid(`--${name} does not belong to this action.`)
    draft[kind] = preset
    kinds.push(kind)
  }
  if (named && !only && kinds.length) draft.kinds = kinds

  if (flags.name !== undefined) draft.name = flags.name
  if (flags.monorepo !== undefined) draft.monorepo = flags.monorepo
  if (flags.auth !== undefined) draft.auth = flags.auth
  if (flags.libs !== undefined && flags.libs !== 'all') draft.libs = split(flags.libs)
  if (flags.components !== undefined) draft.components = split(flags.components)
  if (flags.tools !== undefined) {
    const tools = flags.tools === 'all' ? [...TOOLS] : split(flags.tools)
    if (!tools.length || tools.some((t) => !(TOOLS as readonly string[]).includes(t))) {
      throw new Invalid(`--tools takes ${TOOLS.join(', ')} or all.`)
    }
    draft.tools = tools as Tool[]
  }
  for (const [name, key] of [['api-port', 'apiPort'], ['web-port', 'webPort']] as const) {
    const port = flags[name]
    if (port === undefined) continue
    if (portError(port)) throw new Invalid(`--${name}: ${portError(port)}.`)
    draft[key] = Number(port)
  }
  if (flags.database !== undefined) {
    if (databaseError(flags.database)) throw new Invalid(`--database: ${databaseError(flags.database)}.`)
    draft.database = flags.database
  }
  if (flags.git !== undefined) draft.git = flags.git
  if (flags.commit !== undefined) draft.commit = flags.commit
  if (flags.install !== undefined) draft.install = flags.install
  return draft
}

/** True when a flag answers a question, so `stackkit --name x` means "set up a project". */
export const answersGiven = (flags: Flags) =>
  Object.keys(flags).some((k) => !['help', 'version', 'yes', 'verbose', ...ACTIONS].includes(k))
