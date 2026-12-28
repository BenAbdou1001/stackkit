<p align="center">
  <img src="assets/logo.svg" alt="stackkit" width="420">
</p>

<p align="center"><b>Build without drift.</b></p>

stackkit creates a project the same way every time: the official generators at pinned versions, plus an AI environment
that keeps coding agents on the architecture from the first session to the last.

## Why

An agent that does not know the rules invents them again in every session. stackkit puts the rules in the repository and
checks them:

| In the new project | What it does |
| --- | --- |
| `guides/` | the folder architecture and code rules of each chosen stack |
| Architecture checkers | fail when code breaks those rules |
| Agent hooks | load the guide for the file being edited, guard protected files and risky commands |
| Git hooks and CI | run the checks before code lands |
| Skills, agents, commands | stack skills, review agents, `/implement-issue` and `/review-pr` for GitHub, Linear, Jira or ClickUp |

Works with Claude Code, OpenCode, Cursor and Codex.

## Quick start

Needs Node 24, git and pnpm. Laravel also needs Docker (or PHP 8.4 with Composer).
C++ needs a C++20 compiler, CMake 3.28+ and vcpkg with `VCPKG_ROOT` set; without them, add `--no-install`.

```bash
git clone https://github.com/BenAbdou1001/stackkit.git
cd stackkit
npm install && npm link
stackkit                  # the logo, the four agents on its road, then a menu
```

Every question has a flag, so a project can also be created without any:

```bash
stackkit --setup-project --name shop --backend nestjs --web start --mobile expo --auth --yes
```

Questions come in three chapters: project, features, AI and delivery. The recommended way asks only what you are
building and whether people sign in; "Customise" asks the rest. Before anything is created, a summary lets you change any
answer.

The logo stays at the top with the four agents walking its road beside it, while you answer and while it works; the
list under it shows each stage with its time. Under 30 lines the logo is drawn at half size; under 20 it is plain.
`--verbose` shows the output of every step instead, and `STACKKIT_NO_INTRO=1` skips the opening.

## Stacks

| Part | Stacks | Flag values |
| --- | --- | --- |
| Backend | NestJS, Laravel | `--backend nestjs\|laravel\|none` |
| Web | TanStack Start, React + Vite | `--web start\|vite\|none` |
| Mobile | Expo | `--mobile expo\|none` |
| C++ | CMake, vcpkg, Catch2 | `--setup-cpp` |

Clients default to the chosen backend's development address.

## Your own architecture

Any language or framework can get the same AI environment. Describe it in a folder:

```bash
stackkit --new-architecture go-service      # creates ~/.stackkit/architectures/go-service
# write your rules in notes.md, open the folder with your AI tool, ask it to draft the architecture
stackkit --check-architecture go-service
stackkit --arch-skills go-service golang testing
stackkit --arch go-service --name orders
```

| Command | Does |
| --- | --- |
| `--new-architecture <name>` | the folder, with a skill that drafts it on your own AI subscription |
| `--check-architecture <name\|path\|git URL>` | lists what is wrong |
| `--arch-skills <name\|path> <words...>` | searches [skills.sh](https://skills.sh), pins the ones you tick (`--pick` without a terminal) |
| `--arch <name\|path\|git URL> --name <project>` | creates a project |
| `--setup-ai --arch <name\|path\|git URL>` | adds its AI environment to the current folder |

The folder's `README.md` explains every field: rules, guides, starter files, the commands of the gate, and checks that
need no code (a text a layer may not hold, a pattern its file names must match). Checks match text and names only.

**Read an architecture before using one that is not yours.** It holds commands that run on your machine and instructions
your AI follows, so do not open an unread one in an AI tool either. stackkit shows them and asks before the first use and after every change (`--trust` without a
terminal), and refuses folders that try to replace hooks, settings or instruction files. It does not sandbox the
commands.

## Commands

| Flag | Does |
| --- | --- |
| `--setup-project` | any mix of backend, web and mobile, as a monorepo or separate repos |
| `--setup-backend`, `--setup-frontend`, `--setup-mobile` | one app |
| `--setup-cpp` | one C++ repository: thin programs in `apps/`, logic in `libs/`, one-way dependencies checked at configure time, sanitizers, CI on macOS, Linux and Windows |
| `--setup-ai` | adds the AI environment to the current folder, keeping existing files |
| `--add backend\|web\|mobile` | run at a monorepo root: one more app in `apps/`, linked to `contracts`, rules updated |
| `-h`, `--help` | every option |
| `-v`, `--version` | the version |

| Option | Answers |
| --- | --- |
| `--name` | project name |
| `--monorepo`, `--auth` | yes; `--no-monorepo`, `--no-auth` for no |
| `--libs` | `form,table,zustand,date-fns`, `all` or `none` |
| `--components` | extra shadcn components, such as `dialog,table` |
| `--tools` | `claude,opencode,cursor,codex` or `all` |
| `--api-port`, `--web-port`, `--database` | development settings |
| `--git`, `--commit`, `--install` | each takes a `--no-` form |
| `-y`, `--yes` | ask nothing, use the defaults |
| `--verbose` | show the output of every step |

## Authentication

Asked during setup. Both backends serve the same contract (`presets/_contracts/auth.ts`).

- Email and password, verification link, forgot and reset, change password, sign out.
- Web: `httpOnly` cookies and a CSRF header. Mobile: tokens in the device keychain.
- Google: redirect on the web, ID token on mobile. Without client ids the Google routes answer 503.
- Email over SMTP (NestJS also has `log` and `http` senders, Laravel uses its mailers).

Before going live:

- Serve the web app and the API from one host, or the web app cannot read the CSRF cookie.
- Emailed links open `WEB_ORIGIN`. A mobile-only project has to change them to the app's scheme.
- Google sign-in on mobile needs client ids in `app.json` and a development build, not Expo Go.
- Rate limits live in the API process (NestJS) or its cache store (Laravel).

## Layout

| Path | Holds |
| --- | --- |
| `src/` | the CLI |
| `arch/` | what projects from your own architecture get, and the skeleton of a new one |
| `presets/<stack>/` | `preset.json` (generator, exact versions, rules), files, guides, agents, commands, skills |
| `presets/_web/` | what both React web presets share |
| `presets/<stack>/auth/` | the files and guides added when authentication is chosen |
| `presets/_contracts/` | the wire types shared by the apps |
| `ai/core/` | what every project gets: hooks, git hooks, guides, issue workflow |
| `ai/skills/` | vendored third-party skills |

## Test

```bash
npm test
```

The presets are proven by creating a real project and running its check.

## Third-party skills

The skills in `ai/skills/` belong to their authors. [`ai/skills.lock.json`](ai/skills.lock.json) names the source
repository of each one.

## License

[MIT](LICENSE). It does not cover `ai/skills/`: each skill keeps its author's terms.
