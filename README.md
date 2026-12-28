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
| Skills, agents, commands | stack skills, review agents and an issue workflow |

Works with Claude Code, OpenCode, Cursor and Codex.

## Quick start

Needs Node 24, git and pnpm. Laravel also needs Docker (or PHP 8.4 with Composer).
C++ needs a C++20 compiler, CMake 3.28+ and vcpkg with `VCPKG_ROOT` set; without them, add `--no-install`.

```bash
git clone https://github.com/BenAbdou1001/stackkit.git
cd stackkit
npm install && npm link
stackkit                  # a menu, arrow keys and checkboxes
```

Every question has a flag, so a project can also be created without any:

```bash
stackkit --setup-project --name shop --backend nestjs --web start --mobile expo --auth --yes
```

Before anything is created, a summary lets you change any answer.

## Stacks

| Part | Stacks | Flag values |
| --- | --- | --- |
| Backend | NestJS, Laravel | `--backend nestjs\|laravel\|none` |
| Web | TanStack Start, React + Vite | `--web start\|vite\|none` |
| Mobile | Expo | `--mobile expo\|none` |
| C++ | CMake, vcpkg, Catch2 | `--setup-cpp` |

Clients default to the chosen backend's development address.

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
