import { createHash } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

export type Log = { written: string[]; skipped: string[] }

/** Every file under `dir`, relative. */
export function walk(dir: string, prefix = ''): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir).flatMap((name) => {
    if (name === '.DS_Store' || name === 'node_modules') return []
    const rel = prefix ? `${prefix}/${name}` : name
    return statSync(join(dir, name)).isDirectory() ? walk(join(dir, name), rel) : [rel]
  })
}

/** `<!-- with:table -->` ... `<!-- /table -->` stays only when the library is kept; `without` is the reverse. */
const BLOCK = /^[ \t]*<!-- (with|without):([\w-]+) -->\n([\s\S]*?)^[ \t]*<!-- \/\2 -->\n/gm

/** `values.libs` is a comma-separated list; left out, every library counts as kept. */
export const fill = (text: string, values: Record<string, string>) => {
  const libs = values.libs?.split(',')
  return text
    .replace(BLOCK, (_, mode: string, lib: string, body: string) =>
      (!libs || libs.includes(lib)) === (mode === 'with') ? body : '',
    )
    .replace(/\{\{(\w+)\}\}/g, (all, key: string) => values[key] ?? all)
}

/** Writes `path` under `root`. An existing file is kept unless `overwrite` is set. */
export function put(root: string, path: string, content: string | Buffer, log: Log, overwrite = false) {
  const target = join(root, path)
  if (!overwrite && existsSync(target)) return void log.skipped.push(path)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, content)
  if (String(content.slice(0, 2)) === '#!') chmodSync(target, 0o755)
  log.written.push(path)
}

/** Templates store dot files with a leading underscore so that tools do not act on them inside stackkit. */
const DOT_FILES = /(^|\/)_(env\.example|gitignore|clang-format|clang-tidy|oxlintrc\.json|prettierignore|prettierrc|swcrc)$/
export const realName = (path: string) => path.replace(DOT_FILES, '$1.$2')

export function copyTree(
  from: string,
  root: string,
  into: string,
  values: Record<string, string>,
  log: Log,
  overwrite = false,
) {
  for (const file of walk(from)) {
    const bytes = readFileSync(join(from, file))
    // a folder may be named after the project: include/{{ns}}/
    const target = [into === '.' ? '' : into, fill(realName(file), values)].filter(Boolean).join('/')
    put(root, target, bytes.includes(0) ? bytes : fill(bytes.toString(), values), log, overwrite)
  }
}

/** Must match hashFolder in ai/core/scripts/check-ai-environment.mjs. */
export function hashFolder(dir: string) {
  const hash = createHash('sha256')
  for (const file of walk(dir).map((f) => `/${f}`).sort()) hash.update(file).update(readFileSync(join(dir, file)))
  return hash.digest('hex')
}
