import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { sync } from '../ai/core/scripts/sync-ai.mjs'
import { identifiers } from './answers.ts'
import type { Kind, Part, Settings, Tool } from './answers.ts'
import { copyTree, fill, hashFolder, put, walk } from './files.ts'
import type { Log } from './files.ts'
import { keptLibs, loadPreset, presetLayers, ROOT, templateValues } from './presets.ts'

export type AiOptions = {
  name: string
  monorepo: boolean
  auth: boolean
  tools: Tool[]
  /** Skills fetched for this project, beyond the vendored ones. */
  skillFolders?: { name: string; dir: string; source: string }[]
} & Settings

export const GUIDE_FOLDER: Record<Kind, string> = { api: 'backend', web: 'frontend', mobile: 'mobile', native: 'cpp', custom: 'stack' }

const CORE = join(ROOT, 'ai/core')
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Rewrites an app-relative pattern to a repo-relative one. */
const inApp = (dir: string, pattern: string) =>
  dir === '.' ? pattern : pattern.startsWith('^') ? `^${escape(dir)}/${pattern.slice(1)}` : pattern

export const checkCommand = (parts: Part[], monorepo: boolean) =>
  !monorepo && parts.every((p) => loadPreset(p.preset).language !== 'typescript') ? 'sh scripts/check.sh' : 'pnpm check'

export function vendoredSkills(parts: Part[], monorepo: boolean, libs?: string[]): string[] {
  const groups = JSON.parse(readFileSync(join(ROOT, 'ai/skills.json'), 'utf8')) as Record<string, string[]>
  const presets = parts.map((p) => loadPreset(p.preset))
  const wanted = [
    ...groups.always!,
    ...(presets.some((p) => p.language === 'typescript') ? groups.typescript! : []),
    ...(monorepo ? groups.monorepo! : []),
    ...parts.flatMap((p) => groups[p.kind] ?? []),
    ...presets.flatMap((p) => p.skills),
  ]
  // the skill of a library that was left out goes with it
  const dropped = new Set(
    presets.flatMap((p) => {
      const kept = new Set(keptLibs(p, libs).map(([id]) => id))
      return Object.entries(p.optional ?? {}).flatMap(([id, lib]) => (kept.has(id) ? [] : (lib.skills ?? [])))
    }),
  )
  return [...new Set(wanted)].filter((skill) => !dropped.has(skill)).sort()
}

function agentsMd(parts: Part[], options: AiOptions, check: string) {
  const presets = parts.map((part) => ({ part, preset: loadPreset(part.preset) }))
  const rules = [
    'Stay inside the issue Scope; nothing from Out of scope. [scope](guides/general/scope-and-issues.md)',
    'Read the guides of the layer you touch before editing. [index](guides/README.md)',
    'The stack is fixed: no new library without the owner. [principles](guides/general/principles.md)',
    ...presets.flatMap(({ preset }) => preset.rules),
    'Never read or write `.env` files; only `.env.example`.',
    'Never edit protected files or disable a check to get green. [gates](guides/general/quality-gates.md)',
    `\`${check}\` passes before you report done. [done](guides/general/definition-of-done.md)`,
    'Branch, PR to `develop` with `Refs #<n>`; never commit or push unless asked. [git](guides/general/git-and-commits.md)',
  ]
  const commands = [
    [check, 'the full gate'],
    ...presets.flatMap(({ part, preset }) =>
      preset.commands.map(([command, does]) => [part.dir === '.' ? command : `cd ${part.dir} && ${command}`, does]),
    ),
    ['node scripts/sync-ai.mjs', 'copy `.claude/` to the other AI tool folders'],
  ]
  return `# ${options.name}

${presets.map(({ part, preset }) => `- \`${part.dir}\`: ${fill(preset.summary, templateValues(parts, options))}`).join('\n')}

This file is an index. Rules live in [guides/](guides/README.md). **If two rules conflict, or one is unclear: stop and ask the owner.**

## Non-negotiables

${rules.map((r, i) => `${i + 1}. ${r}`).join('\n')}

## Commands

| Command | Does |
| --- | --- |
${commands.map(([c, d]) => `| \`${c}\` | ${d} |`).join('\n')}
`
}

function guideIndex(guides: string[]) {
  const sections = new Map<string, string[]>()
  for (const guide of guides) {
    const folder = guide.includes('/') ? guide.split('/')[0]! : 'root'
    sections.set(folder, [...(sections.get(folder) ?? []), guide])
  }
  const body = [...sections]
    .map(([folder, list]) => {
      const links = list.map((g) => `- [${g.split('/').at(-1)!.replace('.md', '')}](${g})`)
      return `## ${folder}\n\n${links.join('\n')}`
    })
    .join('\n\n')
  return `# Guides\n\nThe only place rules are written.\n\n${body}\n`
}

function engineeringSkill(guides: string[], skills: string[]) {
  return `---
name: engineering-guides
description: Which guides to read and which skills exist. Use at the start of any change.
---

# Engineering guides map

The guides win over vendored skills.

## Guides

${guides.map((g) => `- [${g}](../../../guides/${g})`).join('\n')}

## Vendored skills

${skills.map((s) => `\`${s}\``).join(', ')}
`
}

function ciYml(check: string, database: boolean, php: string[], name: string) {
  const composer = php
    .map((dir) => `      - run: composer install --no-interaction --no-progress\n${dir === '.' ? '' : `        working-directory: ${dir}\n`}`)
    .join('')
  const setupPhp = php.length
    ? `      - uses: shivammathur/setup-php@v2
        with:
          php-version: '8.4'
          coverage: none
${composer}`
    : ''
  const service = `    services:
      postgres:
        image: postgres:17
        env: { POSTGRES_PASSWORD: postgres, POSTGRES_DB: ${name}_test }
        ports: ['5433:5432']
        options: --health-cmd pg_isready --health-interval 5s --health-retries 10
`
  const head = `name: ci
on:
  pull_request:
  push:
    branches: [develop, main]
jobs:
  check:
    runs-on: ubuntu-latest
${database ? service : ''}    steps:
      - uses: actions/checkout@v4
`
  const node = `      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: pnpm
      - run: pnpm install --frozen-lockfile
`
  return `${head}${check === 'pnpm check' ? node : ''}${setupPhp}      - run: ${check}\n${database ? '      - run: pnpm test:int\n' : ''}`
}

const IGNORED = [
  'node_modules/',
  '.DS_Store',
  '.env',
  '.env.*',
  '!.env.example',
  '.claude/worktrees/',
  '.claude/settings.local.json',
]

/** Some skeletons ignore AI tool folders: re-include them, or none of this gets committed. */
export const reincluded = (lines: string[]) =>
  lines.flatMap((line) => /^\/?(\.(?:claude|opencode|cursor|codex|agents))\/?$/.exec(line)?.[1] ?? []).map((f) => `!/${f}/`)

/** Writes the whole AI environment of one repository. Existing files are never overwritten. */
export function writeAi(root: string, parts: Part[], options: AiOptions): Log {
  const log: Log = { written: [], skipped: [] }
  const presets = parts.map((part) => ({ part, preset: loadPreset(part.preset) }))
  const check = checkCommand(parts, options.monorepo)
  const values = { name: options.name, check, ...identifiers(options.name), ...templateValues(parts, options) }
  const skills = vendoredSkills(parts, options.monorepo, options.libs)
  mkdirSync(root, { recursive: true })

  copyTree(join(CORE, 'claude'), root, '.claude', values, log)
  copyTree(join(CORE, 'githooks'), root, '.githooks', values, log)
  copyTree(join(CORE, 'scripts'), root, 'scripts', values, log)
  copyTree(join(CORE, 'github'), root, '.github', values, log)
  copyTree(join(CORE, 'guides'), root, 'guides', values, log)
  // the contracts package exists in a monorepo with a TypeScript app
  const contracts = options.monorepo && presets.some((p) => p.preset.language === 'typescript')
  if (contracts) copyTree(join(ROOT, 'presets/_contracts/guides'), root, 'guides/general', values, log)

  for (const { part } of presets) {
    for (const layer of presetLayers(part.preset).flatMap((dir) => [dir, ...(options.auth ? [join(dir, 'auth')] : [])])) {
      copyTree(join(layer, 'guides'), root, `guides/${GUIDE_FOLDER[part.kind]}`, values, log)
      // a stack with its own CI replaces the generic workflow written below
      copyTree(join(layer, 'github'), root, '.github', values, log)
      for (const folder of ['agents', 'commands', 'skills']) {
        copyTree(join(layer, folder), root, `.claude/${folder}`, values, log)
      }
    }
  }

  const sources = JSON.parse(readFileSync(join(ROOT, 'ai/skills.lock.json'), 'utf8')).skills
  const installed = [
    ...skills.map((name) => ({ name, dir: join(ROOT, 'ai/skills', name), source: sources[name]?.source as string })),
    ...(options.skillFolders ?? []),
  ]
  const lock: Record<string, { source: string; sha256: string }> = {}
  for (const { name, dir, source } of installed) {
    if (!existsSync(dir)) throw new Error(`Skill "${name}" is missing from ai/skills.`)
    // copied byte for byte: placeholders in third-party text are theirs, not ours
    for (const file of walk(dir)) put(root, `.claude/skills/${name}/${file}`, readFileSync(join(dir, file)), log)
    lock[name] = { source, sha256: hashFolder(join(root, '.claude/skills', name)) }
  }
  put(root, 'skills-lock.json', `${JSON.stringify({ version: 1, skills: lock }, null, 2)}\n`, log)

  const guides = walk(join(root, 'guides'))
    .filter((f) => f.endsWith('.md') && f !== 'README.md')
    .sort()
  put(root, 'guides/README.md', guideIndex(guides), log)
  const names = installed.map((s) => s.name).sort()
  put(root, '.claude/skills/engineering-guides/SKILL.md', engineeringSkill(guides, names), log)

  const rules = presets.flatMap(({ part, preset }) =>
    preset.guideRules.map(([pattern, list]): [string, string[]] => [
      inApp(part.dir, pattern),
      list.map((g) => `guides/${GUIDE_FOLDER[part.kind]}/${g}`).filter((g) => existsSync(join(root, g))),
    ]),
  )
  const stack = {
    name: options.name,
    tools: options.tools,
    apps: presets.map(({ part, preset }) => ({ dir: part.dir, preset: part.preset, onEdit: preset.onEdit })),
    guideRules: [
      ...rules.filter(([, list]) => list.length),
      ...(contracts ? [['^packages/contracts/', ['guides/general/contracts.md']]] : []),
      ['^(guides/|AGENTS\\.md|CLAUDE\\.md|\\.claude/)', ['guides/general/ai-workflow.md']],
    ],
    protected: presets.flatMap(({ part, preset }) => preset.protected.map(([p, why]) => [inApp(part.dir, p), why])),
    deny: [],
    ask: [],
    vendoredSkills: names,
  }
  put(root, '.claude/stack.json', `${JSON.stringify(stack, null, 2)}\n`, log)
  put(root, '.claude/settings.local.json', '{}\n', log)
  put(
    root,
    '.claude/context.md',
    `# ${options.name}: read before coding\n\nStart at \`AGENTS.md\`. Rules live in \`guides/\`. Use the generators. Run \`${check}\` before finishing and report honestly.\nNever commit or push unless asked.\n`,
    log,
  )
  put(root, 'AGENTS.md', agentsMd(parts, options, check), log)
  put(root, 'CLAUDE.md', '@AGENTS.md\n', log)
  put(root, '.github/copilot-instructions.md', 'Read `AGENTS.md` and the guides in `guides/` before changing code.\n', log)
  put(root, '.github/workflows/ci.yml', ciYml(
    check,
    presets.some((p) => 'test:int' in p.preset.scripts),
    presets.filter((p) => p.preset.language === 'php').map((p) => p.part.dir),
    values.database,
  ), log)

  if (options.tools.includes('opencode')) {
    put(root, '.opencode/plugins/guardrails.js', readFileSync(join(CORE, 'opencode/guardrails.js')), log)
    const config = { $schema: 'https://opencode.ai/config.json', instructions: ['AGENTS.md'] }
    put(root, 'opencode.json', `${JSON.stringify(config, null, 2)}\n`, log)
  }
  if (options.tools.includes('codex')) put(root, '.codex/hooks.json', readFileSync(join(CORE, 'codex/hooks.json')), log)
  // a tool folder that already has its own version of a file keeps it
  const keep = new Set<string>(sync(root, { check: true }).filter((f: string) => existsSync(join(root, f))))
  log.written.push(...sync(root, { keep }))
  log.skipped.push(...keep)
  mkdirSync(join(root, '.claude/worktrees'), { recursive: true })

  const path = join(root, '.gitignore')
  const current = existsSync(path) ? readFileSync(path, 'utf8') : ''
  const lines = current.split('\n').map((line) => line.trim())
  const missing = [...reincluded(lines), ...IGNORED].filter((line) => !lines.includes(line))
  if (missing.length) {
    appendFileSync(path, `${current && !current.endsWith('\n') ? '\n' : ''}${missing.join('\n')}\n`)
  }
  return log
}
