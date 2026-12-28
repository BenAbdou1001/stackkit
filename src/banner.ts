// The top of the screen: the logo and its slogan, with the agents walking the road. It stays while the rest scrolls.
import { stripVTControlCharacters, styleText } from 'node:util'

import { ROAD_ROWS, roadLines } from './road.ts'
import { logo, smallLogo } from './theme.ts'

const TALL = 30 // rows from which the mark is drawn at full size
const GAP = 2
const MIN_ROAD = 30
const MAX_ROAD = 64
// a menu fits under the header on the standard 80 by 24 terminal
const BODY = 12 // the fewest lines a question needs under the header
const INTRO_MS = 2400
const LOGO_FIRST = 6 // frames of the logo alone before the road appears

type Header = { columns: number; depth: number; progress: number; under?: boolean; compact?: boolean }

/** The road carries the mark on to the right, or goes under it while the tool opens and on a narrow terminal. */
export function headerLines(version: string, t: number, { columns, depth, progress, under, compact }: Header) {
  const name = `${styleText('bold', 'stackkit')} ${styleText('dim', `v${version}`)}`
  const slogan = styleText('dim', 'build without drift')
  const width = (line: string) => stripVTControlCharacters(line).length
  const mark = compact ? smallLogo() : logo().split('\n')
  // at half size the words are wider than the mark, so the road starts after them
  const words = compact ? [name, slogan] : [`${name}  ${slogan}`]
  const column = Math.max(...mark.map(width), ...(compact ? words.map(width) : [])) + GAP
  const beside = !under && columns >= column + MIN_ROAD + 1
  if (!beside) {
    // one column short of the edge, so that no line wraps
    const road = roadLines(t, { columns: Math.min(MAX_ROAD, columns - 1), depth, progress })
    return [...mark, ...words, '', ...road]
  }
  // as tall as the mark: the rails meet its two bars and the lane its middle
  const left = compact ? [...mark, ...words] : mark
  const road = roadLines(t, { columns: Math.min(MAX_ROAD, columns - column - 1), rows: left.length, depth, progress })
  const joined = left.map((line, i) => `${line}${' '.repeat(column - width(line))}${road[i]}`)
  return compact ? joined : [...joined, ...words]
}

export type Terminal = {
  columns: number
  rows: number
  getColorDepth(): number
  write(chunk: string): unknown
  on?(event: 'resize', listener: () => void): unknown
}

export function createBanner(version: string, out: Terminal = process.stdout) {
  let timer: NodeJS.Timeout | undefined
  let t = 0
  let done = 1
  let cleared = false
  const lines = (under = false) =>
    headerLines(version, t, { columns: out.columns, depth: out.getColorDepth(), progress: done, under, compact: out.rows < TALL })
  const height = () => lines().length + 1
  // the cursor is put back where the question left it
  const draw = () =>
    out.write(`\u001b7${[...lines(), ''].map((line, i) => `\u001b[${i + 1};1H${line}\u001b[K`).join('')}\u001b8`)

  /** Gives the whole screen back: the header stays as text and scrolls away with the rest. */
  const unpin = () => {
    if (!timer) return
    clearInterval(timer)
    timer = undefined
    out.write('\u001b7\u001b[r\u001b8')
  }
  /** Lets go when `need` lines do not fit under the header. */
  const fit = (need: number) => {
    const fits = out.rows - height() >= need
    if (!fits) unpin()
    return fits
  }
  /** Draws the header and empties what is under it. */
  const pin = (need = BODY) => {
    if (!fit(need)) return false
    const top = height() + 1
    if (!timer) {
      // what was on the screen goes up into the scrollback instead of being wiped
      out.write(`${cleared ? '' : '\n'.repeat(out.rows)}\u001b[H\u001b[2J\u001b[${top};${out.rows}r`)
      cleared = false
      timer = setInterval(() => {
        t += 2
        draw()
      }, 1000 / 15)
      timer.unref()
    }
    draw()
    out.write(`\u001b[${top};1H\u001b[J`)
    return true
  }
  const progress = (fraction: number) => {
    done = fraction
    if (timer) draw()
  }

  /** The logo, then the road under it. Any key skips. */
  async function intro(input = process.stdin) {
    if (out.rows <= lines(true).length) return
    out.write(`${'\n'.repeat(out.rows)}\u001b[H\u001b[2J\u001b[?25l`)
    let frame = 0
    let interrupted = false
    const paint = () => {
      t += 2
      const all = lines(true)
      const shown = frame++ < LOGO_FIRST ? all.slice(0, all.length - ROAD_ROWS - 1) : all
      out.write(`\u001b[H${shown.join('\u001b[K\n')}\u001b[K`)
    }
    await new Promise<void>((resolve) => {
      const stop = (key?: Buffer) => {
        clearInterval(animation)
        clearTimeout(end)
        input.off('data', stop)
        interrupted = key?.[0] === 3
        resolve()
      }
      const animation = setInterval(paint, 1000 / 15)
      const end = setTimeout(stop, INTRO_MS)
      input.setRawMode(true)
      input.on('data', stop)
      input.resume()
      paint()
    })
    input.setRawMode(false)
    input.pause()
    out.write('\u001b[0m\u001b[H\u001b[2J\u001b[?25h')
    cleared = true
    if (interrupted) process.exit(130)
  }

  // a resized terminal forgets the region, so let go rather than draw over the questions
  out.on?.('resize', unpin)
  return { intro, pin, unpin, fit, height, progress, pinned: () => Boolean(timer) }
}
