import assert from 'node:assert/strict'
import { test } from 'node:test'
import { stripVTControlCharacters } from 'node:util'

import { createBanner, headerLines } from '../src/banner.ts'

const lines = (columns: number, under = false) =>
  headerLines('1.0.0', 0, { columns, depth: 24, progress: 1, under }).map((l) => stripVTControlCharacters(l))

const braille = /[\u2801-\u28ff]/

test('the road continues the logo: same lines, rails level with its two paper bars', () => {
  const header = lines(110)
  assert.equal(header.length, 11)
  // the ten lines of the mark, then the slogan alone
  for (const i of [0, 9]) assert.match(header[i]!.slice(30), /^[\u2801-\u28ff]+$/)
  assert.ok(header.slice(0, 10).every((l) => /^.{0,28}(█|\s)/.test(l)))
  assert.equal(header[10], 'stackkit v1.0.0  build without drift')
  for (const line of header) assert.ok(line.length <= 30 + 64)
})

test('the road goes under the logo while it opens, and when there is no room beside it', () => {
  assert.match(lines(61)[0]!.slice(30), braille)
  for (const header of [lines(110, true), lines(60)]) {
    assert.equal(header[10], 'stackkit v1.0.0  build without drift')
    assert.match(header.at(-1)!, braille)
    assert.equal(header.length, 18)
  }
})

test('the standard 80 by 24 terminal keeps the header, at half size, with room for the longest first question', () => {
  const out = { columns: 80, rows: 24, getColorDepth: () => 24, write: () => true }
  const banner = createBanner('1.0.0', out)
  assert.equal(banner.pin(), true)
  assert.equal(banner.height(), 8)
  // seven choices under the chapters
  assert.equal(banner.fit(15), true)
  banner.unpin()
})

test('the half size mark has the same shape, five lines by fourteen', () => {
  const header = headerLines('1.0.0', 0, { columns: 80, depth: 24, progress: 1, compact: true }).map((l) => stripVTControlCharacters(l))
  assert.equal(header.length, 7)
  assert.equal(header[0]!.slice(0, 14), '██████████████')
  assert.equal(header[5]!.slice(0, 15), 'stackkit v1.0.0')
  assert.equal(header[6]!.slice(0, 19), 'build without drift')
})

function terminal(rows: number) {
  let text = ''
  const out = { columns: 110, rows, getColorDepth: () => 24, write: (chunk: string) => ((text += chunk), true) }
  return { out, written: () => text }
}

test('the header stays put: only what is under it scrolls, until it is let go', () => {
  const { out, written } = terminal(40)
  const banner = createBanner('1.0.0', out)
  assert.equal(banner.pin(), true)
  assert.ok(written().includes('\u001b[13;40r'))
  banner.unpin()
  // the region is given back without moving the cursor
  assert.ok(written().endsWith('\u001b7\u001b[r\u001b8'))
})

test('a header that would leave no room for the question is let go, or never pinned', () => {
  const small = terminal(16)
  assert.equal(createBanner('1.0.0', small.out).pin(), false)
  assert.equal(small.written(), '')

  const { out, written } = terminal(40)
  const banner = createBanner('1.0.0', out)
  banner.pin()
  assert.equal(banner.fit(20), true)
  assert.equal(banner.fit(30), false)
  assert.equal(banner.pinned(), false)
  assert.ok(written().endsWith('\u001b7\u001b[r\u001b8'))
})
