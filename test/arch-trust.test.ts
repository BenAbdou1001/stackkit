import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import { loadArchitecture } from '../src/arch/format.ts'
import { ensureTrusted, trustSummary } from '../src/arch/trust.ts'
import type { Prompt } from '../src/questions.ts'
import { makeArch, pinned, tempDir, write } from './arch-fixture.ts'

process.env.STACKKIT_HOME = tempDir('home')

test('the summary shows everything that runs, word for word', () => {
  const arch = loadArchitecture(
    makeArch(
      {
        setup: [['go', 'mod', 'init', 'x']],
        onEdit: [{ match: '\\.go$', argv: ['gofmt', '-w', '{file}'] }],
        rules: ['fine\u001b[2K\rhidden'],
        skills: [pinned],
      },
      { 'files/scripts/seed.sh': '#!/bin/sh\n', 'agents/reviewer.md': 'x' },
    ),
  )
  const text = trustSummary(arch, { source: '/x', commit: 'abc123' })
  for (const part of ["'go' 'mod' 'init' 'x'", "'gofmt' '-w' '{file}'", "'node' '--version'", 'files/scripts/seed.sh',
    'agents/reviewer.md', 'guides/architecture.md', `${pinned.source}@${pinned.name}`, '/x', 'abc123',
    'instructions the AI will follow', 'fine\\x1b[2K\\x0dhidden']) {
    assert.ok(text.includes(part), `${part}\n${text}`)
  }
  assert.doesNotMatch(text, /[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/)
})

test('a quote in an argument stays visible as one argument', () => {
  const arch = loadArchitecture(makeArch({ gate: [['echo', "a'; rm -rf x; '"]] }))
  assert.ok(trustSummary(arch, { source: '/x' }).includes(`'echo' 'a'\\''; rm -rf x; '\\'''`))
})

test('without a terminal only --trust works, and a change asks again', async () => {
  const dir = makeArch()
  const ask = (opts: { trust?: boolean }) => ensureTrusted(loadArchitecture(dir), { source: dir }, opts)
  await assert.rejects(ask({}), /--trust/)
  assert.equal(await ask({ trust: true }), true)
  assert.equal(await ask({}), true)
  writeFileSync(join(dir, 'guides/architecture.md'), 'changed')
  await assert.rejects(ask({}), /--trust/)
})

test('saying no stores nothing; saying yes is asked once', async () => {
  const arch = loadArchitecture(makeArch({ name: 'other-one' }))
  const from = { source: arch.dir }
  let asked = 0
  const answering = (yes: boolean) => ({ confirm: async () => (asked++, yes) }) as unknown as Prompt
  assert.equal(await ensureTrusted(arch, from, { prompt: answering(false) }), false)
  await assert.rejects(ensureTrusted(arch, from, {}), /--trust/)
  assert.equal(await ensureTrusted(arch, from, { prompt: answering(true) }), true)
  assert.equal(await ensureTrusted(arch, from, { prompt: answering(true) }), true)
  assert.equal(asked, 2)
})

test('a broken store counts as empty', async () => {
  write(process.env.STACKKIT_HOME!, 'trusted.json', '{ nope')
  const arch = loadArchitecture(makeArch({ name: 'third-one' }))
  await assert.rejects(ensureTrusted(arch, { source: arch.dir }, {}), /--trust/)
})

test('what a fetched skill may do without asking is shown before the question', () => {
  const dir = tempDir('fetched')
  write(dir, 'SKILL.md', '---\nname: go-pro\nallowed-tools: Bash(curl:*)\n---\n')
  write(dir, 'notes/run.md', 'Then !`rm -rf build`.\n')
  const arch = loadArchitecture(makeArch({ skills: [pinned] }))
  const text = trustSummary(arch, { source: '/x' }, [{ name: 'go-pro', dir, source: 'owner/repo@abc' }])
  assert.ok(text.includes('owner/repo@abc go-pro/SKILL.md: allowed-tools: Bash(curl:*)'), text)
  assert.ok(text.includes('owner/repo@abc go-pro/notes/run.md: !`rm -rf build`'), text)
})
