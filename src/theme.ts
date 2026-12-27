// The brand in the terminal: its colours and logo. @clack/prompts has fixed colours, so its ANSI codes are swapped on the way out.
import { styleText } from 'node:util'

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

/** `depth` is the terminal's colour depth in bits; under 8 the colours stay as they are. */
export function recolor(text: string, depth: number) {
  if (depth < 8) return text
  const kind = depth >= 24 ? 'full' : 'indexed'
  return SWAPS.reduce((out, [code, ground, colour]) => out.replaceAll(`${ESC}${code}m`, `${ESC}${ground};${colour[kind]}m`), text)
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

/** The mark in blocks, two columns a pixel so it stays square, with the name beside it. */
export function logo(version: string) {
  // green is one of the codes brandTerminal turns lime, and default text stays readable on a light terminal
  const paint = (run: string) => {
    const blocks = (run.startsWith('.') ? ' ' : '█').repeat(run.length * 2)
    return run.startsWith('L') ? styleText('green', blocks) : blocks
  }
  const beside: Record<number, string> = {
    4: `${styleText('bold', 'stackkit')} ${styleText('dim', `v${version}`)}`,
    5: styleText('dim', 'build without drift'),
  }
  return MARK.map((row, i) => `  ${row.match(/(.)\1*/g)!.map(paint).join('')}   ${beside[i] ?? ''}`.trimEnd()).join('\n')
}
