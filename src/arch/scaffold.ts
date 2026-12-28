// A new architecture folder of the person's own, and the ones they have.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { NAME_PATTERN } from '../answers.ts'
import { fill, put, walk } from '../files.ts'
import { ROOT } from '../presets.ts'
import { Invalid } from '../questions.ts'
import { BUILT_IN, stackkitHome } from './format.ts'

const architectures = () => join(stackkitHome(), 'architectures')

export const savedArchitectures = () =>
  existsSync(architectures())
    ? readdirSync(architectures(), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort()
    : []

export function newArchitecture(name: string) {
  if (!NAME_PATTERN.test(name)) throw new Invalid(`${name}: use 3 to 50 lowercase letters, digits and hyphens.`)
  if (BUILT_IN.includes(name)) throw new Invalid(`"${name}" is a built-in stack.`)
  const dir = join(architectures(), name)
  if (existsSync(dir)) throw new Invalid(`${dir} exists already.`)
  const skeleton = join(ROOT, 'arch/skeleton')
  const log = { written: [], skipped: [] }
  for (const file of walk(skeleton)) {
    const content = readFileSync(join(skeleton, file), 'utf8')
    // only the JSON takes the name: the other files explain the placeholders
    const filled = file === 'architecture.json' ? fill(content, { name }) : content
    put(dir, file.replace(/^_claude\//, '.claude/'), filled, log)
  }
  return dir
}
