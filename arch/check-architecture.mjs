// The rules of this architecture that a tool can check, from scripts/architecture-checks.json.
// Run: node scripts/check-architecture.mjs
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const LIST = 'scripts/architecture-checks.json'
const { forbid = [], names = [] } = JSON.parse(readFileSync(join(root, LIST), 'utf8'))
const SKIP = new Set(['node_modules', 'vendor'])

const problems = []
const visit = (prefix) => {
  for (const entry of readdirSync(join(root, prefix), { withFileTypes: true })) {
    const path = prefix ? `${prefix}/${entry.name}` : entry.name
    if (entry.isDirectory()) {
      // only the guides of the project: a folder of code may have that name too
      if (!entry.name.startsWith('.') && !SKIP.has(entry.name) && path !== 'guides') visit(path)
    } else if (entry.isFile() && path !== LIST) check(path, entry.name)
  }
}

function check(path, name) {
  for (const rule of names) {
    if (new RegExp(rule.in).test(path) && !new RegExp(rule.match).test(name)) problems.push(`${path}: ${rule.why}`)
  }
  const rules = forbid.filter((rule) => new RegExp(rule.in).test(path))
  if (!rules.length) return
  const bytes = readFileSync(join(root, path))
  if (bytes.includes(0)) return
  const text = bytes.toString()
  for (const rule of rules) if (text.includes(rule.text)) problems.push(`${path}: ${rule.why}`)
}

visit('')
if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
if (!process.argv.includes('--quiet')) console.log('architecture check passed')
