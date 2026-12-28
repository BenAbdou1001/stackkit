import assert from 'node:assert/strict'
import { test } from 'node:test'
import { stripVTControlCharacters } from 'node:util'

import { drift, ROAD_ROWS, roadLines } from '../src/road.ts'

test('no agent ever gets past a rail, and every one comes back to the lane', () => {
  for (let p = -0.5; p <= 1.5; p += 0.001) assert.ok(Math.abs(drift(p, 10)) <= 10, String(p))
  assert.deepEqual([drift(0, 10), drift(1, 10), drift(2, 10)], [0, 0, 0])
  assert.ok(drift(0.45, 10) > 9.9)
})

test('the road is as wide as asked and as tall as it says', () => {
  for (const t of [0, 54, 200]) {
    const lines = roadLines(t, { columns: 60, depth: 24, progress: 0.5 })
    assert.equal(lines.length, ROAD_ROWS)
      // small enough to read as a loader: braille holds eight dots in a character
      assert.equal(ROAD_ROWS, 6)
      for (const line of lines) assert.match(stripVTControlCharacters(line), /^[\u2800-\u28ff ]+$/)
    for (const line of lines) assert.equal(stripVTControlCharacters(line).length, 60)
  }
})

test('the lane is lit as far as the work has got', () => {
  const lime = (progress: number) => roadLines(0, { columns: 90, depth: 24, progress }).join('').split('198;242;78').length
  assert.ok(lime(0.9) > lime(0.1))
})

test('a taller road gives the agents further to stray, and they stay between its rails', () => {
  const inked = (rows: number) => {
    const used = new Set<number>()
    for (let t = 0; t < 400; t++) {
      roadLines(t, { columns: 60, rows, depth: 24 }).forEach((line, i) => {
        if (stripVTControlCharacters(line).includes('\u28ff')) used.add(i)
      })
    }
    return used.size
  }
  assert.ok(inked(10) > inked(6))
  assert.equal(roadLines(0, { columns: 60, rows: 10, depth: 24 }).length, 10)
})

test('nothing is painted behind the road, so it sits on the terminal background', () => {
  assert.ok(!roadLines(0, { columns: 60, depth: 24 }).join('').includes('[48;'))
})

test('the lane is made of whole dashes, with no stray dots beside an agent', () => {
  for (const rows of [6, 10]) {
    for (let t = 0; t < 200; t += 3) {
      const lit = roadLines(t, { columns: 60, rows, depth: 24 }).join('').matchAll(/198;242;78m([^\u001b]*)/g)
      for (const [, run] of lit) assert.match(run!, /^[⣤ ]+$/)
    }
  }
})
