import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import type { Part, PresetId, Settings } from './answers.ts'
import { fill } from './files.ts'

export const ROOT = fileURLToPath(new URL('..', import.meta.url))

export type Rule = [pattern: string, value: string]

export type Preset = {
  summary: string
  /** A folder of presets/ shared by several presets, laid down before this one. */
  extends?: string
  /** Commands run in the app folder once dependencies are installed. */
  postInstall?: string[][]
  /** Extra package.json keys; `{{name}}` is filled. */
  manifest?: Record<string, unknown>
  /** `other` is an architecture of the person's own: its gate is `scripts/check.sh`. */
  language: 'typescript' | 'php' | 'cpp' | 'other'
  /** argv of the official generator, run in the parent of the app folder; `{name}` is the app folder name. Empty when there is none. */
  generator: string[]
  /** Paths the generator leaves behind that the preset replaces or forbids. */
  remove: string[]
  dependencies: Record<string, string>
  devDependencies: Record<string, string>
  authDependencies?: Record<string, string>
  /** An API preset's address in development, filled into the clients as `{{apiUrl}}`, and its default port. */
  url?: string
  port?: number
  /** Libraries the owner can leave out; `authLibs` are kept whenever there is authentication. */
  optional?: Record<string, { label: string; hint?: string; dependencies: Record<string, string>; skills?: string[] }>
  authLibs?: string[]
  /** UI primitives offered on top of the ones every project gets, and the command that adds them. */
  components?: string[]
  componentsCommand?: string[]
  /** Extra commands after `postInstall` when authentication is included. */
  authPostInstall?: string[][]
  /** Where the auth wire types live, and how to import them, outside a monorepo. */
  contract?: { file: string; import: string }
  scripts: Record<string, string>
  /** Vendored skills only this stack needs. */
  skills: string[]
  /** Patterns are relative to the app folder. */
  guideRules: [pattern: string, guides: string[]][]
  protected: Rule[]
  onEdit: { match: string; argv: string[] }[]
  rules: string[]
  commands: Rule[]
}

export const presetDir = (id: PresetId) => join(ROOT, 'presets', id)
export const hasPreset = (id: PresetId) => existsSync(join(presetDir(id), 'preset.json'))
/** A preset made at run time from an architecture folder, with the folders it is laid from. */
const registered = new Map<PresetId, { preset: Preset; layers: string[] }>()
export const registerPreset = (id: PresetId, preset: Preset, layers: string[]) => void registered.set(id, { preset, layers })

export const loadPreset = (id: PresetId): Preset =>
  registered.get(id)?.preset ?? (JSON.parse(readFileSync(join(presetDir(id), 'preset.json'), 'utf8')) as Preset)

/** The folders a preset is made of, in the order they are laid down. */
export function presetLayers(id: PresetId): string[] {
  const own = registered.get(id)
  if (own) return own.layers
  const base = loadPreset(id).extends
  return [...(base ? [join(ROOT, 'presets', base)] : []), presetDir(id)]
}

/** The optional libraries that stay in this preset. */
export const keptLibs = (preset: Preset, libs?: string[]) =>
  Object.entries(preset.optional ?? {}).filter(([id]) => !libs || libs.includes(id))

/** What preset files are filled with, besides the project name. */
export function templateValues(parts: Part[], settings: Settings): Record<string, string> {
  const api = parts.find((p) => p.kind === 'api')
  const preset = api ? loadPreset(api.preset) : undefined
  const values: Record<string, string> = {
    apiPort: String(settings.apiPort ?? preset?.port ?? 4000),
    webPort: String(settings.webPort ?? 3000),
    database: settings.database ?? 'app',
    ...(settings.libs ? { libs: settings.libs.join(',') } : {}),
  }
  return { ...values, apiUrl: fill(preset?.url ?? 'http://localhost:{{apiPort}}', values) }
}
