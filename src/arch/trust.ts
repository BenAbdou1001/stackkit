// Nothing from a shared architecture runs, or instructs an AI, before the person saw it and agreed.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { note } from '@clack/prompts'

import { Invalid } from '../questions.ts'
import type { Prompt } from '../questions.ts'
import { stackkitHome } from './format.ts'
import type { Architecture } from './format.ts'
import { grants } from './front-matter.ts'
import type { SkillFolder } from './project.ts'
import { listTree, treeHash, visible } from './safety.ts'

type From = { source: string; commit?: string }

export const shellQuote = (argv: string[]) => argv.map((a) => `'${a.replaceAll("'", "'\\''")}'`).join(' ')

export function trustSummary(arch: Architecture, from: From, skills: SkillFolder[] = []) {
  const section = (title: string, lines: string[]) => (lines.length ? [title, ...lines.map((l) => `  ${l}`), ''] : [])
  const files = listTree(arch.dir).files.filter((f) => /^(files|github|guides|agents|commands|skills)\//.test(f))
  const asks = (path: string, shown: string) => grants(readFileSync(path, 'utf8')).map((line) => `${shown}: ${line}`)
  const granted = [
    ...files.filter((f) => /^(agents|commands|skills)\/.*\.md$/i.test(f)).flatMap((f) => asks(join(arch.dir, f), f)),
    // the skills from other repositories are followed by the AI just the same
    ...skills.flatMap((s) =>
      listTree(s.dir).files.filter((f) => /\.md$/i.test(f)).flatMap((f) => asks(join(s.dir, f), `${s.source} ${s.name}/${f}`)),
    ),
  ]
  const checks = [
    ...arch.checks.forbid.map((c) => `no "${c.text}" in ${c.in}: ${c.why}`),
    ...arch.checks.names.map((c) => `names in ${c.in} match ${c.match}: ${c.why}`),
  ]
  // line by line, so that no value can start a line of its own
  return [
    `From: ${from.source}${from.commit ? ` at commit ${from.commit}` : ''}`,
    `Project: ${arch.label}. ${arch.summary}${arch.language ? ` (${arch.language})` : ''}`,
    '',
    ...section('Run once, to set the project up:', arch.setup.map(shellQuote)),
    ...section('Run by the check:', arch.gate.map(shellQuote)),
    ...section('Run after every edit by the AI:', arch.onEdit.map((e) => `${e.match}: ${shellQuote(e.argv)}`)),
    ...section('Granted or run by agents, commands and skills:', granted),
    ...section('Rules:', arch.rules),
    ...section('Checks:', checks),
    ...section('Commands the AI is told of:', arch.commands.map(([command, does]) => `${command}: ${does}`)),
    ...section('Guides shown by path:', (arch.guideRules ?? []).map(([path, names]) => `${path}: ${names.join(', ')}`)),
    ...section('Needs installed:', arch.requires),
    ...section('Files:', files),
    ...section('Skills from other repositories:', arch.skills.map((s) => `${s.source}@${s.name} (${s.commit})`)),
    'Guides, agents, commands and skills are instructions the AI will follow. Files may hold scripts and hooks.',
  ]
    .map(visible)
    .join('\n')
}

const store = () => join(stackkitHome(), 'trusted.json')

function trusted(): Record<string, { source: string; at: string }> {
  if (!existsSync(store())) return {}
  try {
    return JSON.parse(readFileSync(store(), 'utf8'))
  } catch {
    return {}
  }
}

/** Asked once per content: any change to the folder is a new architecture. False when the person says no. */
export async function ensureTrusted(arch: Architecture, from: From,
  opts: { prompt?: Prompt; trust?: boolean; skills?: SkillFolder[] }) {
  const hash = treeHash(arch.dir)
  if (trusted()[hash]) return true
  if (!opts.trust) {
    if (!opts.prompt) {
      const ask = `"${arch.name}" is new or has changed. Read the above, then add --trust.`
      throw new Invalid(`${trustSummary(arch, from, opts.skills)}\n\nContent: ${hash}\n${ask}`)
    }
    note(trustSummary(arch, from, opts.skills), `${arch.name}: read before you agree`)
    if (!(await opts.prompt.confirm({ message: 'Use this architecture?', initial: false }))) return false
  }
  mkdirSync(stackkitHome(), { recursive: true })
  const all = { ...trusted(), [hash]: { source: from.source, at: new Date().toISOString() } }
  writeFileSync(store(), `${JSON.stringify(all, null, 2)}\n`)
  return true
}
