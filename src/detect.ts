import { existsSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'

import { PRESETS } from './answers.ts'
import type { Part, PresetId } from './answers.ts'

const manifest = (path: string): Record<string, string> => {
  if (!existsSync(path)) return {}
  const json = JSON.parse(readFileSync(path, 'utf8'))
  return { ...json.dependencies, ...json.devDependencies, ...json.require }
}

function presetAt(dir: string): PresetId | null {
  if (manifest(join(dir, 'composer.json'))['laravel/framework']) return 'api-laravel'
  const deps = manifest(join(dir, 'package.json'))
  if (deps['@nestjs/core']) return 'api-nestjs'
  if (deps.expo) return 'mobile-expo'
  if (deps['@tanstack/react-start']) return 'web-tanstack-start'
  if (deps.react && deps.vite) return 'web-vite-react'
  if (existsSync(join(dir, 'CMakeLists.txt'))) return 'cpp'
  return null
}

/** The stacks found in an existing project: the root first, then each folder under apps/. */
export function detect(root: string): Part[] {
  const repo = basename(root)
  const at = (dir: string): Part[] => {
    const preset = presetAt(join(root, dir))
    return preset ? [{ preset, kind: PRESETS[preset].kind, repo, dir }] : []
  }
  const inRoot = at('.')
  return inRoot.length ? inRoot : ['apps/api', 'apps/web', 'apps/mobile'].flatMap(at)
}
