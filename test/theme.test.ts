import assert from 'node:assert/strict'
import { test } from 'node:test'

import { recolor } from '../src/theme.ts'

const cyan = '\u001b[36mpick\u001b[39m'

test('clack colours become the brand ones, as far as the terminal can show them', () => {
  assert.equal(recolor(cyan, 24), '\u001b[38;2;198;242;78mpick\u001b[39m')
  assert.equal(recolor(cyan, 8), '\u001b[38;5;191mpick\u001b[39m')
  assert.equal(recolor(cyan, 4), cyan)
  assert.equal(recolor('\u001b[31mno\u001b[46m', 24), '\u001b[38;2;232;112;90mno\u001b[48;2;198;242;78m')
})
