// The terminal side of the questions: arrow keys and checkboxes from @clack/prompts.
import * as clack from '@clack/prompts'

import { Cancelled } from './questions.ts'
import type { Prompt } from './questions.ts'

const unwrap = <T>(value: T | symbol): T => {
  if (clack.isCancel(value)) throw new Cancelled()
  return value as T
}

export const terminalPrompt: Prompt = {
  text: async ({ message, initial, validate }) =>
    unwrap<string>(
      await clack.text({
        message,
        initialValue: initial,
        validate: (value) => validate?.((value ?? '').trim()),
      }),
    ).trim(),
  select: async ({ message, options, initial }) =>
    unwrap(await clack.select({ message, options: options as never, initialValue: initial as never })) as never,
  multi: async ({ message, options, initial, required }) =>
    unwrap(
      await clack.multiselect({ message, options: options as never, initialValues: initial as never, required }),
    ) as never,
  confirm: async ({ message, initial }) => unwrap<boolean>(await clack.confirm({ message, initialValue: initial })),
}
