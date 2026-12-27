import { spawn } from 'node:child_process'

import { log, spinner } from '@clack/prompts'

export class SetupError extends Error {}

/** Runs one setup step, named for the person watching. */
export type Run = (label: string, argv: string[], cwd: string) => Promise<void>

/** `quiet` hides a step's output behind a spinner and shows its end only when the step fails. */
export const runner =
  (quiet: boolean): Run =>
  (label, argv, cwd) =>
    new Promise((resolve, reject) => {
      const [command, ...args] = argv as [string, ...string[]]
      const wheel = quiet ? spinner() : undefined
      if (wheel) wheel.start(label)
      else log.step(label)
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
      const done = (code: number | null) => {
        if (code === 0) {
          wheel?.stop(label)
          return resolve()
        }
        wheel?.error(label)
        const output = tail.trim() ? `\n\n${tail.trim()}` : ''
        reject(new SetupError(`"${label}" failed in ${cwd}: ${argv.join(' ')}${output}\n\nThe folder is left as it is.`))
      }
      child.on('error', (error) => ((tail += error.message), done(1)))
      child.on('close', done)
    })
