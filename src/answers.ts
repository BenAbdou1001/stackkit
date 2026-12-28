export const PRESETS = {
  'api-nestjs': { kind: 'api', label: 'NestJS' },
  'api-laravel': { kind: 'api', label: 'Laravel' },
  'web-tanstack-start': { kind: 'web', label: 'TanStack Start' },
  'web-vite-react': { kind: 'web', label: 'React + Vite' },
  'mobile-expo': { kind: 'mobile', label: 'Expo' },
  cpp: { kind: 'native', label: 'C++' },
} as const

/** `custom` is a person's own architecture (src/arch/): no folder of presets/, so it is not in PRESETS. */
export type PresetId = keyof typeof PRESETS | 'custom'
export type Kind = 'api' | 'web' | 'mobile' | 'native' | 'custom'
export const TOOLS = ['claude', 'opencode', 'cursor', 'codex'] as const
export type Tool = (typeof TOOLS)[number]

export type Answers = {
  name: string
  monorepo: boolean
  presets: PresetId[]
  auth: boolean
  tools: Tool[]
} & Settings

/** What has a default. `libs` left out means every optional library. */
export type Settings = {
  libs?: string[]
  components?: string[]
  apiPort?: number
  webPort?: number
  database?: string
  git?: boolean
  commit?: boolean
  install?: boolean
}

/** One app. `repo` is the folder created under the current directory, `dir` is the app's path inside it. */
export type Part = { preset: PresetId; kind: Kind; repo: string; dir: string }

export const NAME_PATTERN = /^[a-z][a-z0-9-]{1,48}[a-z0-9]$/
/** C++ namespaces and CMake targets cannot hold the hyphens of a project name. */
export const identifiers = (name: string) => {
  const ns = name.replaceAll('-', '_')
  return { ns, NS: ns.toUpperCase() }
}
export const validName = (name: string) => NAME_PATTERN.test(name)

const SUFFIX: Record<Kind, string> = { api: 'backend', web: 'web', mobile: 'mobile', native: 'cpp', custom: 'custom' }

export function planParts({ name, monorepo, presets }: Answers): Part[] {
  return presets.map((preset) => {
    const { kind } = PRESETS[preset]
    if (monorepo) return { preset, kind, repo: name, dir: `apps/${kind}` }
    // one part alone keeps the project name; several separate repositories need a suffix each
    return { preset, kind, repo: presets.length === 1 ? name : `${name}-${SUFFIX[kind]}`, dir: '.' }
  })
}
