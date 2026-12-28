// The road of the mark, with the agents on it, drawn in braille dots: small, and the logos keep their shape.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { ROOT } from './presets.ts'

const NAMES = ['claude', 'codex', 'cursor', 'opencode'] as const
type Grids = Record<(typeof NAMES)[number], string[]>

type RGB = readonly [number, number, number]
// null is the terminal's own text colour, so the light marks read on a dark theme and on a light one
type Colour = RGB | null
const LIME: RGB = [198, 242, 78]
const CORAL: RGB = [232, 112, 90]
const DIM: RGB = [108, 112, 120]
const colourOf: Record<(typeof NAMES)[number], Colour> = { claude: [217, 119, 87], codex: null, cursor: null, opencode: null }

const SIZE = 16
const GAP = 4
const DRIFT_EVERY = 38 // frames between two attempts to leave the road
const DRIFT_FRAMES = 34
const HIT = 0.45 // the part of an attempt spent going out

/** The road's least height in lines of the terminal, four rows of dots each: one for the agents, one to stray into. */
export const ROAD_ROWS = 6

/** How far from the lane an agent is, `p` of the way through an attempt: out to the rail, then thrown back. */
export function drift(p: number, reach: number) {
  if (p <= 0 || p >= 1) return 0
  if (p < HIT) return reach * (p / HIT) ** 2
  const q = (p - HIT) / (1 - HIT)
  return reach * (1 - q) ** 2 * Math.cos(q * Math.PI * 1.5)
}

let grids: Grids | undefined
const sprites = () => (grids ??= JSON.parse(readFileSync(join(ROOT, 'assets/agents.json'), 'utf8')) as Grids)

export type Road = { columns: number; depth: number; rows?: number; progress?: number; speed?: number }

type Dot = { colour: Colour; rank: number }

function draw(t: number, { columns, rows = ROAD_ROWS, progress = 1, speed = 0.8 }: Road) {
  const width = 2 * columns
  const height = 4 * rows
  // where an agent's top is on the lane, and how far it can go before the rails
  const middle = (height - SIZE) / 2
  const reach = middle - 1
  const dots = Array.from({ length: height }, () => Array<Dot | undefined>(width).fill(undefined))
  // a character has one colour: the highest rank in it wins
  const set = (x: number, y: number, colour: Colour, rank: number) => {
    if (x >= 0 && x < width && y >= 0 && y < height) dots[y]![x] = { colour, rank }
  }

  const loop = Math.max(width + SIZE, NAMES.length * (SIZE + GAP))
  // spread over the whole road, however wide it is
  const step = loop / NAMES.length
  // starts with the whole convoy on the road
  const at = t * speed + NAMES.length * step
  const n = Math.floor(t / DRIFT_EVERY)
  const leaving = { agent: (n * 3 + 1) % NAMES.length, side: n % 2 ? 1 : -1, p: (t % DRIFT_EVERY) / DRIFT_FRAMES }
  const places = NAMES.map((name, i) => {
    const x = Math.floor((at - i * step + loop * 10) % loop) - SIZE
    const off = leaving.agent === i ? Math.round(drift(leaving.p, reach) * leaving.side) : 0
    return { name, x, off }
  })

  // the lane, lit as far as the work has got, moves against the agents in whole characters: dots cut by halves look like noise
  const lane = height / 2 - 2
  for (let cell = 0; cell < columns; cell++) {
    const x = 2 * cell
    const at = (cell + Math.floor((t * speed) / 2)) % 4
    // a dash an agent stands on goes whole: half of one is a stray mark
    const dash = x - 2 * at
    const under = places.some((p) => Math.abs(p.off) <= SIZE / 2 && dash + 4 > p.x && dash < p.x + SIZE + 1)
    if (at >= 2 || under) continue
    for (const dot of [0, 1, 2, 3]) set(x + (dot % 2), lane + Math.floor(dot / 2), x < progress * width ? LIME : DIM, 0)
  }

  for (const { name, x, off } of places) {
    const colour = Math.abs(off) >= reach - 1 ? CORAL : colourOf[name]
    sprites()[name].forEach((row, dy) => {
      for (let dx = 0; dx < row.length; dx++) if (row[dx] === '#') set(x + dx, middle + off + dy, colour, 2)
    })
  }

  // the rails, lit where they were just hit
  const since = leaving.p - HIT
  const hit = since > -0.05 && since < 0.3 ? places[leaving.agent] : undefined
  for (let x = 0; x < width; x++) {
    const near = hit && x >= hit.x - 4 && x < hit.x + SIZE + 4
    set(x, 0, near && leaving.side < 0 ? CORAL : DIM, 1)
    set(x, height - 1, near && leaving.side > 0 ? CORAL : DIM, 1)
  }
  return dots
}

// the bit of each dot in a braille character: two across, four down
const BITS = [[1, 8], [2, 16], [4, 32], [64, 128]] as const

const to256 = ([r, g, b]: RGB) => 16 + 36 * Math.round((r / 255) * 5) + 6 * Math.round((g / 255) * 5) + Math.round((b / 255) * 5)

/** Frame `t` as lines of braille, on whatever background the terminal has. */
export function roadLines(t: number, road: Road): string[] {
  const code = (colour: Colour) => {
    if (!colour) return '\u001b[39m'
    return road.depth >= 24 ? `\u001b[38;2;${colour.join(';')}m` : `\u001b[38;5;${to256(colour)}m`
  }
  const dots = draw(t, road)
  return Array.from({ length: dots.length / 4 }, (_, line) => {
    let text = ''
    let last = ''
    for (let x = 0; x < road.columns; x++) {
      let bits = 0
      let top: Dot | undefined
      BITS.forEach((pair, dy) =>
        pair.forEach((bit, dx) => {
          const dot = dots[line * 4 + dy]![x * 2 + dx]
          if (!dot) return
          bits |= bit
          if (!top || dot.rank > top.rank) top = dot
        }),
      )
      const next = top ? code(top.colour) : last
      // a plain space, as some fonts show faint dots for an empty braille character
      text += `${next === last ? '' : next}${bits ? String.fromCharCode(0x2800 + bits) : ' '}`
      last = next
    }
    return `${text}\u001b[0m`
  })
}
