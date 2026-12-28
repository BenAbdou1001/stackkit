import assert from 'node:assert/strict'
import { after, test } from 'node:test'

import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { planParts, validName } from '../src/answers.ts'
import type { Answers } from '../src/answers.ts'
import { fill } from '../src/files.ts'
import { draftFrom, parseFlags } from '../src/flags.ts'
import { loadPreset, templateValues } from '../src/presets.ts'
import { change, collect, finalize, Invalid, summaryLines } from '../src/questions.ts'
import type { Draft, Prompt } from '../src/questions.ts'

const answers = (over: Partial<Answers>): Answers => ({
  name: 'shop',
  monorepo: true,
  presets: ['api-nestjs', 'web-tanstack-start'],
  auth: false,
  tools: ['claude'],
  ...over,
})

const cwd = mkdtempSync(join(tmpdir(), 'stackkit-q-'))
after(() => rmSync(cwd, { recursive: true, force: true }))

/** Answers the prompts by message; a question without an entry keeps its initial value. */
const scripted = (replies: Record<string, unknown>) => {
  const asked: string[] = []
  const reply = (message: string, initial: unknown) => {
    asked.push(message)
    const key = Object.keys(replies).find((k) => message.startsWith(k))
    return (key ? replies[key] : initial) as never
  }
  const prompt: Prompt = {
    text: async (q) => reply(q.message, q.initial),
    select: async (q) => reply(q.message, q.initial ?? q.options[0]!.value),
    multi: async (q) => reply(q.message, q.initial),
    confirm: async (q) => reply(q.message, q.initial),
  }
  return { prompt, asked }
}
const run = async (replies: Record<string, unknown>, draft: Draft = {}) => {
  const { prompt, asked } = scripted({ 'Project name': 'shop', ...replies })
  await collect(prompt, draft, { cwd })
  return { answers: finalize(draft, { cwd }), asked, draft, prompt }
}
const flags = (line: string) => draftFrom(parseFlags(line.split(' ')).values)

test('monorepo parts share one repo under apps/', () => {
  const parts = planParts(answers({ presets: ['api-laravel', 'mobile-expo'] }))
  assert.deepEqual(parts.map((p) => [p.repo, p.dir]), [['shop', 'apps/api'], ['shop', 'apps/mobile']])
})

test('separate parts get one repo each, with a suffix', () => {
  const parts = planParts(answers({ monorepo: false }))
  assert.deepEqual(parts.map((p) => [p.repo, p.dir]), [['shop-backend', '.'], ['shop-web', '.']])
})

test('a single separate part keeps the project name', () => {
  const [part] = planParts(answers({ monorepo: false, presets: ['api-nestjs'] }))
  assert.equal(part?.repo, 'shop')
})

test('names with spaces, capitals or separators are refused', () => {
  for (const bad of ['My App', 'Shop', '../x', 'a/b', '-a', 'a', '']) assert.equal(validName(bad), false, bad)
  assert.equal(validName('my-shop2'), true)
})

test('full stack is the first choice and takes every part', async () => {
  const { answers: result } = await run({})
  assert.deepEqual(result.presets, ['api-nestjs', 'web-tanstack-start', 'mobile-expo'])
  assert.equal(result.monorepo, true)
  assert.deepEqual(result.libs, ['form', 'table', 'zustand', 'date-fns'])
  assert.deepEqual([result.apiPort, result.webPort, result.database, result.git, result.commit, result.install], [4000, 3000, 'app', true, false, true])
})

test('authentication keeps the form library and does not offer to drop it', async () => {
  const { answers: result } = await run({ 'The rest': 'custom', 'Include authentication': true, Libraries: [] })
  assert.deepEqual(result.libs, ['form'])
})

test('one part asks only what concerns it', async () => {
  const { answers: result, asked } = await run({ 'What are you building': 'api', 'Which backend': 'api-laravel' })
  assert.deepEqual(result.presets, ['api-laravel'])
  assert.equal(result.apiPort, 8000)
  assert.ok(!asked.some((q) => /web stack|Libraries|components/.test(q)), asked.join())
})

test('changing the parts from the summary asks what the new part needs', async () => {
  const { draft, asked } = await run({ 'What are you building': 'api' })
  const { prompt, asked: again } = scripted({ 'What are you building': 'api-web', 'Which web stack': 'web-vite-react' })
  await change(prompt, draft, { cwd }, 'kinds')
  assert.ok(!asked.includes('Which web stack?'))
  assert.ok(again.includes('Which web stack?'))
  assert.deepEqual(finalize(draft, { cwd }).presets, ['api-nestjs', 'web-vite-react'])
  assert.ok(summaryLines(draft, { cwd }).some((line) => line.includes('React + Vite')))
})

test('flags answer every question, so nothing is left to ask', async () => {
  const draft = flags(
    '--setup-project --name shop --backend laravel --web vite --mobile none --no-monorepo --auth --libs table ' +
      '--components dialog,table --tools claude --api-port 8100 --web-port 3100 --database shop_db --commit --no-install',
  )
  assert.deepEqual(finalize(draft, { cwd }), {
    name: 'shop',
    monorepo: false,
    presets: ['api-laravel', 'web-vite-react'],
    auth: true,
    tools: ['claude'],
    libs: ['form', 'table'],
    components: ['dialog', 'table'],
    apiPort: 8100,
    webPort: 3100,
    database: 'shop_db',
    git: true,
    commit: true,
    install: false,
  })
})

test('flags that cannot work are refused', () => {
  for (const line of ['--backend rails', '--nope', '--api-port 80', '--database Shop', '--tools vim', '--setup-ai --setup-mobile']) {
    assert.throws(() => flags(line), Invalid, line)
  }
  for (const line of ['--name shop', '--backend nestjs', '--name shop --backend nestjs --web start --api-port 3000', '--name shop --backend nestjs --libs nope']) {
    assert.throws(() => finalize(flags(line), { cwd }), Invalid, line)
  }
})

test('ports, database name and libraries reach the preset files', () => {
  const parts = planParts(answers({ presets: ['api-laravel', 'web-vite-react'] }))
  const values = templateValues(parts, { apiPort: 8100, webPort: 3100, database: 'shop_db', libs: ['table'] })
  assert.equal(values.apiUrl, 'http://localhost:8100/api')
  assert.equal(fill(loadPreset('web-vite-react').summary, values).includes('3100'), true)
  const guide = 'a\n<!-- with:table -->\nT\n<!-- /table -->\n<!-- with:form -->\nF\n<!-- /form -->\n{{database}}'
  assert.equal(fill(guide, values), 'a\nT\nshop_db')
  assert.equal(fill(guide, { name: 'x' }), 'a\nT\nF\n{{database}}')
})

test('the recommended way asks only what is built and whether people sign in', async () => {
  const { answers: result, asked } = await run({})
  assert.deepEqual(asked, ['Project name', 'What are you building?', 'Which backend?', 'Which web stack?',
    'The rest of the setup', 'Include authentication (email and Google)?'])
  assert.deepEqual([result.monorepo, result.tools.length, result.git, result.install], [true, 4, true, true])
})

test('customising asks the details too, each in its chapter', async () => {
  const chapters: string[] = []
  const { prompt, asked } = scripted({ 'Project name': 'shop', 'The rest': 'custom' })
  await collect(prompt, {}, { cwd }, (step) => chapters.push(step.chapter))
  for (const question of ['One monorepo (pnpm + Turborepo)?', 'Which AI tools?']) assert.ok(asked.includes(question), question)
  // a chapter is never left and come back to
  assert.deepEqual(chapters.filter((c, i) => c !== chapters[i - 1]), ['Project', 'Features', 'AI & delivery'])
})

test('the recommended-or-custom question is left out when there is no detail left to ask', async () => {
  const line = '--setup-project --name shop --backend nestjs --web none --mobile none --monorepo --no-auth --tools claude ' +
    '--api-port 4000 --database app --git --no-commit --install'
  const { prompt, asked } = scripted({})
  await collect(prompt, flags(line), { cwd })
  assert.deepEqual(asked, [])
  const added = scripted({ 'Project name': 'shop' })
  await collect(added.prompt, {}, { cwd, add: true })
  assert.ok(!added.asked.includes('The rest of the setup'))
})
