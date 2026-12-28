# Your architecture

stackkit creates projects from this folder, with the same AI environment as its own stacks: your rules in `AGENTS.md`,
your guides, hooks, the git workflow, skills and checks.

```text
architecture.json      required
notes.md               your architecture and rules in your own words
guides/*.md            copied to guides/stack/
files/                 starter files
agents/ commands/ skills/   copied into .claude/
github/                your own CI workflow
```

## architecture.json

Only `format`, `name` and `rules` are required.

```json
{
  "format": 1,
  "name": "go-service",
  "label": "Go service",
  "summary": "Go REST service with packages in internal/",
  "language": "go",
  "rules": ["Handlers call services; services call stores."],
  "requires": ["go"],
  "setup": [["go", "mod", "init", "{{name}}"]],
  "gate": [["go", "vet", "./..."], ["go", "test", "./..."]],
  "onEdit": [{ "match": "\\.go$", "argv": ["gofmt", "-w", "{file}"] }],
  "checks": {
    "forbid": [{ "in": "^internal/domain/", "text": "\"database/sql\"", "why": "The domain does not know the database." }],
    "names": [{ "in": "^internal/", "match": "^[a-z0-9_]+\\.go$", "why": "File names are snake_case." }]
  },
  "commands": [["go run ./cmd/{{name}}", "start the service"]],
  "guideRules": [["^internal/", ["architecture.md"]]]
}
```

| Field | Means |
| --- | --- |
| `format` | `1` |
| `name` | 3 to 50 lowercase letters, digits and hyphens; not a built-in stack |
| `label`, `summary` | what the project is, for people and for `AGENTS.md` |
| `language` | `typescript` also installs the TypeScript skills |
| `rules` | the rules an agent must never break, one sentence each |
| `requires` | tools that must be installed |
| `setup` | commands run once, after the files are written; each is a list of arguments, without a shell |
| `gate` | commands `scripts/check.sh` runs after the rule checks |
| `onEdit` | commands run after an agent edits a file that matches; `{file}` is that file |
| `checks.forbid` | files whose path matches `in` must not hold the text `text` |
| `checks.names` | files whose path matches `in` must have a name that matches `match` |
| `skills` | pinned by `stackkit --arch-skills`, not by hand |
| `commands` | rows of the command table in `AGENTS.md` |
| `guideRules` | which guides an agent is shown for which paths; without it, all of them for every source file |

`in`, `match` and the paths of `guideRules` are regular expressions. `text` is plain text. Checks match text and file
names only: they do not read code, so the guides and the reviewers still matter.

`{{name}}`, `{{ns}}` (the name with `_`) and `{{NS}}` are filled in files, file names, guides and commands.

## What a folder may not bring

Hooks, settings, git hooks, AI instruction files, the checkers of the AI environment, environment files other than
`.env.example`, and symbolic links. stackkit writes those itself. A `.gitignore` in `files/` may not keep them out of git.

The front matter of agents, commands and `SKILL.md` takes the usual fields only: none that runs code or lifts a
permission prompt (`hooks`, `permissionMode`, `mcpServers`). `allowed-tools` and inline commands are shown before use.

## Then

```bash
stackkit --check-architecture <name>
stackkit --arch-skills <name> <words...>
stackkit --arch <name> --name <project>
```
