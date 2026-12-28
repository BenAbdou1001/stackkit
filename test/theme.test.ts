import assert from 'node:assert/strict'
import { test } from 'node:test'

import { stripVTControlCharacters } from 'node:util'

import { header, logo, recap, recolor } from '../src/theme.ts'

const cyan = '\u001b[36mpick\u001b[39m'

test('clack colours become the brand ones, as far as the terminal can show them', () => {
  assert.equal(recolor(cyan, 24), '\u001b[38;2;198;242;78mpick\u001b[39m')
  assert.equal(recolor(cyan, 8), '\u001b[38;5;191mpick\u001b[39m')
  assert.equal(recolor(cyan, 4), cyan)
  assert.equal(recolor('\u001b[31mno\u001b[46m', 24), '\u001b[38;2;232;112;90mno\u001b[48;2;198;242;78m')
})

test('the header says where you are and what you have answered', () => {
  const draft = { name: 'shop', kinds: ['api' as const], api: 'api-nestjs' as const, auth: true, libs: ['form'], mode: 'custom' as const }
  assert.equal(recap(draft), 'shop · NestJS · sign-in · 1 library')
  // a part with one possible stack is never asked about, and still shows
  assert.equal(recap({ kinds: ['web' as const, 'mobile' as const] }), 'Expo')
  const text = stripVTControlCharacters(header('Features', recap(draft), 100))
  assert.match(text, /✔ Project ── ● Features ── ○ AI & delivery ── ○ Review/)
  assert.match(text, /shop · NestJS/)
  for (const line of header('Review', 'x'.repeat(300), 80).split('\n')) assert.ok(stripVTControlCharacters(line).length <= 80)
})

test('the option in focus stands out from the dim ones', () => {
  const focused = '\u001b[32m●\u001b[39m New project \u001b[2m(full stack)\u001b[22m'
  assert.equal(recolor(focused, 24),
    '\u001b[38;2;198;242;78m● \u001b[1mNew project \u001b[22m\u001b[39m\u001b[2m(full stack)\u001b[22m')
})

test('the words go under the logo where they would not fit beside it', () => {
  const widest = (columns: number) =>
    Math.max(...stripVTControlCharacters(logo('1.0.0', columns)).split('\n').map((l) => l.length))
  assert.ok(widest(40) <= 40)
  assert.ok(widest(80) > 40)
})
