// What a shared architecture may bring, and what identifies its content.
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { Invalid } from '../questions.ts'

/** How a case-insensitive file system compares names, so that a reserved path cannot be written another way. */
export const fold = (text: string) => text.normalize('NFKC').replace(/\p{Cf}/gu, '').toUpperCase().toLowerCase()

const TOOL_FOLDERS = ['.claude', '.agents', '.cursor', '.codex', '.opencode', '.githooks', '.git']
const INSTRUCTIONS = [
  'agents.md',
  'agents.override.md',
  'claude.md',
  'claude.local.md',
  'gemini.md',
  '.cursorrules',
  '.mcp.json',
  'opencode.json',
  'opencode.jsonc',
]
const WRITTEN_BY_STACKKIT = [
  'skills-lock.json',
  'scripts/check.sh',
  'scripts/check-ai-environment.mjs',
  'scripts/sync-ai.mjs',
  'scripts/architecture-checks.json',
  '.github/copilot-instructions.md',
]

/** Writes out what cannot be seen, or could move the cursor, draw a line or reorder text. */
export const visible = (text: string) =>
  text.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, (char) => {
    const code = char.codePointAt(0)!
    return code < 256 ? `\\x${code.toString(16).padStart(2, '0')}` : `\\u{${code.toString(16)}}`
  })

/** How the file systems that ignore case, and Windows with trailing dots and spaces, read the parts of a path. */
const partsOf = (path: string) => fold(path).split('/')
const trimmed = (part: string) => part.replace(/[. ]+$/, '')

/** Why no file of a shared architecture may have this path, whatever folder it is in. */
export function unsafePath(path: string): string | undefined {
  // `<` and `>` keep the template blocks of fill() out of file names
  if (/[\p{C}\p{Zl}\p{Zp}<>:\\]/u.test(path)) return 'holds a character a file name may not'
  const parts = partsOf(path)
  if (path.startsWith('/') || parts.some((part) => part === '..' || !trimmed(part))) return 'leaves the project'
  if (parts.some((part) => trimmed(part) === '.git')) return 'is part of the AI guardrails'
  return undefined
}

/** Why a file of a shared architecture may not land at `path` in a project, or nothing when it may. */
export function reservedPath(path: string): string | undefined {
  const unsafe = unsafePath(path)
  if (unsafe) return unsafe
  const parts = partsOf(path).map(trimmed)
  if (parts.some((part) => TOOL_FOLDERS.includes(part))) return 'is part of the AI guardrails'
  if (parts[0] === 'guides') return 'guides belong in the guides/ folder of the architecture'
  // a folder of a reserved name replaces the file as surely as a file does
  for (const [i, name] of parts.entries()) {
    if (INSTRUCTIONS.includes(name)) return 'stackkit writes the AI instructions'
    if (WRITTEN_BY_STACKKIT.includes(parts.slice(0, i + 1).join('/'))) return 'stackkit writes this file'
    if (/^\.env(\..+)?$/.test(name) && name !== '.env.example') return 'environment files hold secrets'
  }
  return undefined
}

/** Every file of an architecture folder. Links are refused, not followed; the folder's own .git is not part of it. */
export function listTree(dir: string): { files: string[]; problems: string[] } {
  const files: string[] = []
  const problems: string[] = []
  const visit = (at: string, prefix: string) => {
    for (const entry of readdirSync(at, { withFileTypes: true })) {
      // the same names copyTree leaves behind, so what is hashed and shown is what gets copied
      if (entry.name === '.DS_Store' || entry.name === 'node_modules' || (!prefix && entry.name === '.git')) continue
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name
      if (entry.isSymbolicLink()) problems.push(`${rel}: symbolic link`)
      else if (entry.isDirectory()) visit(join(at, entry.name), rel)
      else if (entry.isFile()) files.push(rel)
      else problems.push(`${rel}: not a regular file`)
    }
  }
  visit(realpathSync(dir), '')
  return { files: files.sort(), problems }
}

export function treeHash(dir: string) {
  const hash = createHash('sha256')
  for (const file of listTree(dir).files) {
    const bytes = readFileSync(join(dir, file))
    hash.update(`${file}\0${bytes.length}\0`).update(bytes)
  }
  return hash.digest('hex')
}

/** A private copy of the folder: what is checked, shown and agreed to is then what gets used. */
export function snapshot(dir: string) {
  const { files, problems } = listTree(dir)
  if (problems.length) throw new Invalid(problems.map(visible).join('\n'))
  const copy = mkdtempSync(join(tmpdir(), 'stackkit-arch-'))
  for (const file of files) {
    mkdirSync(dirname(join(copy, file)), { recursive: true })
    copyFileSync(join(dir, file), join(copy, file))
  }
  return copy
}
