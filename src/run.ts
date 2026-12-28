import { spawn } from 'node:child_process'

import { log, spinner } from '@clack/prompts'

export class SetupError extends Error {}

/** Runs one setup step, named for the person watching. */
export type Run = (label: string, argv: string[], cwd: string) => Promise<void>

/** Runs a command. `quiet` keeps the end of its output instead of showing it. */
export const execute = (argv: string[], cwd: string, quiet: boolean) =>
  new Promise<{ code: number | null; tail: string }>((resolve) => {
    const [command, ...args] = argv as [string, ...string[]]
    const child = spawn(command, args, {
      cwd,
      env: { ...process.env, CI: '1' },
      // no input: a tool that stops to ask fails instead of hanging behind the spinner
      stdio: quiet ? ['ignore', 'pipe', 'pipe'] : ['ignore', 'inherit', 'inherit'],
    })
    let tail = ''
    const keep = (chunk: Buffer) => (tail = (tail + chunk).slice(-4000))
    child.stdout?.on('data', keep)
    child.stderr?.on('data', keep)
    child.on('error', (error) => resolve({ code: 1, tail: tail + error.message }))
    child.on('close', (code) => resolve({ code, tail }))
  })

export function failure(label: string, argv: string[], cwd: string, tail: string) {
  const output = tail.trim() ? `\n\n${tail.trim()}` : ''
  return new SetupError(`"${label}" failed in ${cwd}: ${argv.join(' ')}${output}\n\nThe folder is left as it is.`)
}

/** `quiet` hides a step's output behind a spinner and shows its end only when the step fails. */
export const runner =
  (quiet: boolean): Run =>
  async (label, argv, cwd) => {
    const wheel = quiet ? spinner() : undefined
    if (wheel) wheel.start(label)
    else log.step(label)
    const { code, tail } = await execute(argv, cwd, quiet)
    if (code === 0) return wheel?.stop(label)
    wheel?.error(label)
    throw failure(label, argv, cwd, tail)
  }
