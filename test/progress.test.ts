import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { stripVTControlCharacters } from 'node:util'

import { planParts } from '../src/answers.ts'
import type { Answers } from '../src/answers.ts'
import { createProject } from '../src/create.ts'
import { progress, stagesFor } from '../src/progress.ts'
import { SetupError } from '../src/run.ts'

const full = { name: 'shop', monorepo: true, presets: ['api-nestjs', 'web-tanstack-start'] as const, auth: false, tools: [] }
const parts = planParts({ ...full, presets: [...full.presets] })

test('the stages follow what was asked for', () => {
  const titles = (over: object) => stagesFor(parts, { git: true, commit: false, install: true, ...over }).map((s) => s.title)
  assert.deepEqual(titles({}), ['Create backend', 'Create web front end', 'Git repository', 'Install packages',
    'Finish the setup', 'Format', 'Check'])
  assert.deepEqual(titles({ install: false, git: false }), ['Create backend', 'Create web front end'])
  assert.equal(titles({ commit: true }).at(-1), 'First commit')
})

function terminal() {
  let text = ''
  const out = { columns: 100, rows: 30, getColorDepth: () => 24, write: (chunk: string) => ((text += chunk), true) }
  return { out, shown: () => stripVTControlCharacters(text) }
}
const node = (code: string) => [process.execPath, '-e', code]

test('each step is shown as it runs and ticked when it is done', async () => {
  const { out, shown } = terminal()
  const ui = progress('Creating shop', stagesFor(parts, { git: true, commit: false, install: false }), out)
  await ui.run('Generate api with the official api-nestjs generator', node(''), process.cwd())
  await ui.run('Generate web with the official web-tanstack-start generator', node(''), process.cwd())
  await ui.run('Start a git repository', node(''), process.cwd())
  ui.end()
  const last = shown().slice(shown().lastIndexOf('Creating shop'))
  assert.match(last, /3 of 3/)
  assert.equal(last.match(/✔/g)!.length, 3)
})

test('a step that fails is marked, and its own words are kept', async () => {
  const { out, shown } = terminal()
  const ui = progress('Creating shop', stagesFor(parts, { git: false, commit: false, install: false }), out)
  await assert.rejects(
    ui.run('Generate api with the official api-nestjs generator', node("console.error('boom'); process.exit(1)"), process.cwd()),
    (error: Error) => error instanceof SetupError && error.message.includes('boom'),
  )
  ui.end()
  assert.match(shown().slice(shown().lastIndexOf('Creating shop')), /^✖ {2}Create backend/m)
})

test('the screen is borrowed while it works, then given back with the list', () => {
  let text = ''
  const out = { columns: 100, rows: 30, getColorDepth: () => 24, write: (chunk: string) => ((text += chunk), true) }
  progress('Creating shop', stagesFor(parts, { git: true, commit: false, install: false }), out).end()
  const [during, after] = text.split('\u001b[?1049l')
  assert.ok(during!.startsWith('\u001b[?1049h'))
  assert.match(stripVTControlCharacters(after!), /Creating shop[\s\S]*Git repository/)
})

test('under a pinned header it draws below it, on the same screen', () => {
  let text = ''
  const out = { columns: 100, rows: 30, getColorDepth: () => 24, write: (chunk: string) => ((text += chunk), true) }
  const lit: number[] = []
  const stages = stagesFor(parts, { git: true, commit: false, install: false })
  progress('Creating shop', stages, out, { top: 14, lit: (done) => lit.push(done) }).end()
  assert.ok(!text.includes('\u001b[?1049'))
  assert.ok(text.includes('\u001b[14;1H'))
  assert.equal(lit[0], 0)
})

const cwd = mkdtempSync(join(tmpdir(), 'stackkit-stages-'))
after(() => rmSync(cwd, { recursive: true, force: true }))

test('every stage is reached by a command that really runs, in order', async () => {
  const cases: Partial<Answers>[] = [
    { presets: ['api-nestjs', 'web-tanstack-start', 'mobile-expo'], auth: true },
    // one repository each: the stages repeat, one repository after the other
    { presets: ['api-nestjs', 'web-vite-react'], monorepo: false },
  ]
  for (const [i, over] of cases.entries()) {
    const answers: Answers = { name: `case${i}`, monorepo: true, presets: [], auth: false, tools: ['claude'],
      apiPort: 4000, webPort: 3000, database: 'app', git: true, commit: true, install: true, ...over }
    const labels: string[] = []
    await createProject(cwd, answers, async (label, argv, dir) => {
      labels.push(label)
      // stands in for the official generators: the folder and a package.json
      const app = label.match(/^Generate (\w+)/)?.[1]
      if (!app) return
      // it is given the folder to create: the app's in a monorepo, the repository's otherwise
      const at = join(dir, argv.find((a) => a.endsWith(app) || a.startsWith(answers.name)) ?? '.')
      mkdirSync(at, { recursive: true })
      writeFileSync(join(at, 'package.json'), '{"name":"x","type":"module"}')
    })
    const stages = stagesFor(planParts(answers), { ...answers, git: true, commit: true, install: true })
    let at = 0
    const reached = new Set<number>()
    for (const label of labels) {
      const next = stages.findIndex((s, j) => j >= at && s.match.test(label))
      if (next >= 0) reached.add((at = next))
    }
    assert.deepEqual(stages.filter((_, j) => !reached.has(j)).map((s) => s.title), [], `${answers.presets}: ${labels.join(' | ')}`)
  }
})
