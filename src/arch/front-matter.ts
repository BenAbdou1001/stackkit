// What the agents, commands and skills of a shared architecture may ask of an AI tool.
const ALLOWED = ['name', 'description', 'when_to_use', 'tools', 'disallowedTools', 'allowed-tools', 'disallowed-tools',
  'model', 'effort', 'color', 'maxTurns', 'skills', 'license', 'metadata', 'version', 'author', 'tags', 'category',
  'compatibility', 'argument-hint', 'arguments', 'disable-model-invocation', 'user-invocable', 'paths', 'context',
  'agent', 'mode', 'temperature', 'subtask']

/** The fields that run commands or lift the permission prompts, wherever a skill comes from. */
export const RUNS_OR_FREES = /^["']?(hooks|permissionMode|mcpServers)["']?\s*:/m

export const frontMatter = (text: string) =>
  /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(\r?\n|$)/.exec(text)?.[1]

/**
 * The first line of the front matter that is not a known field. Only known ones pass, because YAML has too many ways to
 * write a key for a list of forbidden ones.
 */
export function unknownField(text: string): string | undefined {
  const lines = (frontMatter(text) ?? '').split(/\r\n|\r|\n|\x85|\u2028|\u2029/)
  const content = lines.filter((line) => line.trim() && !line.trim().startsWith('#'))
  // an indented first line would make the indented lines the top level
  if (content[0] && /^\s/.test(content[0])) return content[0]
  return content.find((line) => {
    if (/^[\s-]/.test(line)) return false
    const key = /^([A-Za-z_-]+):(\s|$)/.exec(line)?.[1]
    return !key || !ALLOWED.includes(key)
  })
}

/** What a tool may do without asking, and what it runs before the AI reads the text. */
export function grants(text: string) {
  const front = frontMatter(text)
  const inline = [...text.matchAll(/!`([^`\n]+)`/g)].map((match) => `!\`${match[1]}\``)
  const blocks = [...text.matchAll(/^[ \t]*```![^\n]*\n([\s\S]*?)^[ \t]*```/gm)].flatMap((m) => m[1]!.trim().split('\n'))
  return [...(front && /^allowed-tools:/m.test(front) ? front.split(/\r?\n/) : []), ...inline, ...blocks]
}
