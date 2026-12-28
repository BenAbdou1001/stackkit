// The brand in the terminal: its colours and logo. @clack/prompts has fixed colours, so its ANSI codes are swapped on the way out.
import { styleText } from 'node:util'

import { PRESETS } from './answers.ts'
import { KINDS, stacksOf } from './questions.ts'
import type { Chapter, Draft } from './questions.ts'

const ESC = '\u001b['
// lime #C6F24E, drift coral #E8705A; the second value is the nearest of 256 colours
const LIME = { full: '2;198;242;78', indexed: '5;191' }
const CORAL = { full: '2;232;112;90', indexed: '5;167' }

const SWAPS: [code: number, ground: 38 | 48, colour: typeof LIME][] = [
  [32, 38, LIME],
  [34, 38, LIME],
  [35, 38, LIME],
  [36, 38, LIME],
  [46, 48, LIME],
  [31, 38, CORAL],
  [33, 38, CORAL],
]

// how @clack/prompts draws the option in focus: a green dot, then the plain label
const FOCUSED = /\u001b\[32m●\u001b\[39m ([^\u001b\n]+)/g

/** `depth` is the terminal's colour depth in bits; under 8 the colours stay as they are. */
export function recolor(text: string, depth: number) {
  if (depth < 8) return text
  const kind = depth >= 24 ? 'full' : 'indexed'
  // the label of the option in focus joins its dot in bold lime; the others stay dim
  const focused = text.replace(FOCUSED, `${ESC}32m● ${ESC}1m$1${ESC}22m${ESC}39m`)
  return SWAPS.reduce((out, [code, ground, colour]) => out.replaceAll(`${ESC}${code}m`, `${ESC}${ground};${colour[kind]}m`), focused)
}

export function brandTerminal(out: NodeJS.WriteStream = process.stdout) {
  // getColorDepth exists only on a terminal, and answers 1 under NO_COLOR
  const depth = out.isTTY ? out.getColorDepth() : 1
  if (depth < 8) return
  const write = out.write.bind(out)
  out.write = ((chunk: string | Uint8Array, ...rest: never[]) =>
    write(typeof chunk === 'string' ? recolor(chunk, depth) : chunk, ...rest)) as typeof out.write
}

// the mark (assets/mark.svg): P is paper, L is lime
const MARK = [
  'PPPPPPPPPPPPPP',
  'PPPPPPPPPPPPPP',
  '...PPP........',
  'LL.PPP.LLLLLLL',
  'LL.....LLLLLLL',
  'LLLLLLLLLLLLLL',
  '........LLL...',
  'PPPPPPP.LLL.PP',
  'PPPPPPP.....PP',
  'PPPPPPPPPPPPPP',
]

/** The same mark at half the size for a short terminal: one column a pixel, two pixels a character. */
export function smallLogo() {
  return Array.from({ length: MARK.length / 2 }, (_, line) =>
    [...MARK[2 * line]!].map((upper, x) => {
      const lower = MARK[2 * line + 1]![x]!
      // the two halves of a character are never of two different colours in this mark
      const block = upper === '.' ? (lower === '.' ? ' ' : '▄') : lower === '.' ? '▀' : '█'
      return upper === 'L' || lower === 'L' ? styleText('green', block) : block
    }).join(''),
  )
}

/** The mark in blocks, two columns a pixel so it stays square. With a version, the name and slogan go with it. */
export function logo(version?: string, columns = 80) {
  // green is one of the codes brandTerminal turns lime, and default text stays readable on a light terminal
  const paint = (run: string) => {
    const blocks = (run.startsWith('.') ? ' ' : '█').repeat(run.length * 2)
    return run.startsWith('L') ? styleText('green', blocks) : blocks
  }
  const mark = MARK.map((row) => row.match(/(.)\1*/g)!.map(paint).join(''))
  if (version === undefined) return mark.join('\n')
  const name = `${styleText('bold', 'stackkit')} ${styleText('dim', `v${version}`)}`
  const slogan = styleText('dim', 'build without drift')
  // under the mark where they would not fit beside it
  if (columns < 51) return [...mark, name, slogan].join('\n')
  return mark.map((line, i) => (i === 4 ? `${line}   ${name}` : i === 5 ? `${line}   ${slogan}` : line)).join('\n')
}

const CHAPTERS = ['Project', 'Features', 'AI & delivery', 'Review'] as const

/** The answers so far on one line, instead of a trail of finished questions. */
export function recap(draft: Draft) {
  const count = (n: number | undefined, one: string, many: string) => (n === undefined ? '' : `${n} ${n === 1 ? one : many}`)
  return [
    draft.name,
    // a part with one possible stack is never asked about
    ...KINDS.map((kind) => {
      const only = draft.kinds?.includes(kind) && stacksOf(kind).length === 1 ? stacksOf(kind)[0]!.value : undefined
      const id = draft[kind] ?? only
      return id && id !== 'custom' ? PRESETS[id].label : ''
    }),
    draft.monorepo ? 'monorepo' : '',
    draft.auth ? 'sign-in' : '',
    count(draft.libs?.length, 'library', 'libraries'),
    count(draft.tools?.length, 'AI tool', 'AI tools'),
  ]
    .filter(Boolean)
    .join(' · ')
}

/** What every question sits under: the chapters, and the recap. */
export function header(chapter: Chapter | 'Review', answered: string, columns: number, named = true) {
  const at = CHAPTERS.indexOf(chapter)
  const mark = (name: string, i: number) =>
    i < at ? styleText('green', `✔ ${name}`) : i === at ? styleText(['bold', 'green'], `● ${name}`) : styleText('dim', `○ ${name}`)
  // the rail of chapters, without the name when the terminal is narrow
  const rail = CHAPTERS.map(mark).join(styleText('dim', ' ── '))
  const title = named && columns >= 80 ? `${styleText('bold', 'stackkit')}   ` : ''
  const line = answered.length > columns - 4 ? `${answered.slice(0, columns - 5)}…` : answered
  return `\n${title}${rail}\n${styleText('dim', line)}\n`
}
