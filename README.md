<p align="center">
  <img src="assets/logo.svg" alt="stackkit" width="420">
</p>

<p align="center"><b>Build without drift.</b></p>

<p align="center">
  Create a project the same way every time: the official generators at pinned versions,<br>
  plus an AI environment that keeps coding agents on your architecture.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/node-24-c6f24e?labelColor=1e2024" alt="Node 24">
  <img src="https://img.shields.io/badge/agents-Claude%20Code%20%C2%B7%20OpenCode%20%C2%B7%20Cursor%20%C2%B7%20Codex-c6f24e?labelColor=1e2024" alt="Claude Code, OpenCode, Cursor and Codex">
  <img src="https://img.shields.io/badge/license-MIT-c6f24e?labelColor=1e2024" alt="MIT license">
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#what-you-get">What you get</a> ·
  <a href="#stacks">Stacks</a> ·
  <a href="#your-own-architecture">Your own architecture</a> ·
  <a href="#flags">Flags</a>
</p>

<p align="center">
  <img src="assets/demo.svg" alt="stackkit creates a project, Neovim shows its folders and AI environment, an agent is blocked, then commit hooks reject and accept changes" width="842">
</p>

<p align="center"><sub>Recorded runs. NestJS and TanStack Start are created, installed and checked (27 seconds with a warm package cache, sped up).<br>Then Neovim shows the folder structure and pages through the AI environment. A real Claude Code session, replayed from its log,<br>tries to weaken a checker, switch the hooks off and commit without the git hooks, and is blocked three times.<br>Last, real commits: the hooks reject a drifted AI folder and a broken architecture, then accept the fixes.</sub></p>

## Why

An agent that does not know the rules invents them again in every session. stackkit puts the rules in the repository and
checks them.

```mermaid
flowchart LR
  A[Your answers] --> B[Official generators<br>at pinned versions]
  B --> C[Folder architecture,<br>guides, checkers, skills]
  C --> D{An agent edits code}
  D --> E[Checks]
  E -->|a rule is broken| D
  E -->|it passes| F[Git hooks and CI]
```

## Quick start

Needs Node 24, git and pnpm.

```bash
git clone https://github.com/BenAbdou1001/stackkit.git
cd stackkit
npm install && npm link
stackkit
```

Or skip the questions, since each one has a flag:

```bash
stackkit --setup-project --name shop --backend nestjs --web start --mobile expo --auth --yes
```

> [!NOTE]
> Laravel also needs Docker, or PHP 8.4 with Composer. C++ needs a C++20 compiler, CMake 3.28+ and vcpkg with
> `VCPKG_ROOT` set; without them, add `--no-install`.

### How a run goes

1. **Questions** in three chapters: project, features, AI and delivery. The recommended way asks only what you are
   building and whether people sign in. "Customise" asks the rest.
2. **Summary**, where any answer can still be changed.
3. **Creation**, with every stage and its time listed.

The logo stays at the top with four agents on its road. Under 30 lines the logo is drawn at half size; under 20 it is
plain. `--verbose` shows the output of every step, and `STACKKIT_NO_INTRO=1` skips the opening.

## What you get

The project from the recording:

```text
shop/
├── apps/
│   ├── api/              NestJS
│   └── web/              TanStack Start
├── packages/contracts/   wire types shared by the apps
├── guides/               36 rule files: general, backend, frontend
├── AGENTS.md             where every agent starts
├── .claude/              hooks, 37 skills, 5 review agents, 5 commands
├── .opencode/  .cursor/  .codex/  .agents/
├── .githooks/            commit-msg, pre-commit
└── .github/              CI
```

| Layer | What it does |
| --- | --- |
| **Guides** | the folder architecture and code rules of each chosen stack |
| **Architecture checkers** | fail when code breaks those rules |
| **Agent hooks** | guard protected files and risky commands, check each edit |
| **Git hooks and CI** | run the checks before code lands |
| **Skills** | third-party skills for the stacks you picked |
| **Review agents** | architecture, backend, UI, spec and issue guardians |
| **Commands** | `/check`, `/new-module`, `/new-feature`, `/implement-issue`, `/review-pr` |

`/implement-issue` and `/review-pr` work with GitHub, Linear, Jira and ClickUp.

The live hooks are not the same in every tool:

| Tool | Guards files and commands | Checks each edit | Loads the guide for the edited file |
| --- | :---: | :---: | :---: |
| Claude Code | ✓ | ✓ | ✓ |
| OpenCode | ✓ | ✓ | |
| Codex | ✓ | | |
| Cursor | | | |

Git hooks and CI apply to all four.

## Stacks

| Part | Stacks | Flag |
| --- | --- | --- |
| Backend | NestJS, Laravel | `--backend nestjs\|laravel\|none` |
| Web | TanStack Start, React + Vite | `--web start\|vite\|none` |
| Mobile | Expo | `--mobile expo\|none` |
| C++ | CMake, vcpkg, Catch2 | `--setup-cpp` |

Web and mobile apps point at the chosen backend's development address.

## Authentication

Asked during setup. Both backends serve the same contract (`presets/_contracts/auth.ts`).

- Email and password, verification link, forgot and reset, change password, sign out.
- Web: `httpOnly` cookies and a CSRF header. Mobile: tokens in the device keychain.
- Google: redirect on the web, ID token on mobile. Without client ids the Google routes answer 503.
- Email over SMTP (NestJS also has `log` and `http` senders, Laravel uses its mailers).

<details>
<summary><b>Before going live</b></summary>

- Serve the web app and the API from one host, or the web app cannot read the CSRF cookie.
- Emailed links open `WEB_ORIGIN`. A mobile-only project has to change them to the app's scheme.
- Google sign-in on mobile needs client ids in `app.json` and a development build, not Expo Go.
- Rate limits live in the API process (NestJS) or its cache store (Laravel).

</details>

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

> [!WARNING]
> Read an architecture before using one that is not yours. It holds commands that run on your machine and instructions
> your AI follows, so do not open an unread one in an AI tool either. stackkit shows them and asks before the first use
> and after every change (`--trust` without a terminal), and refuses folders that try to replace hooks, settings or
> instruction files. It does not sandbox the commands.

## Flags

| Action | Does |
| --- | --- |
| `--setup-project` | any mix of backend, web and mobile, as a monorepo or separate repos |
| `--setup-backend`, `--setup-frontend`, `--setup-mobile` | one app |
| `--setup-cpp` | one C++ repository: thin programs in `apps/`, logic in `libs/`, one-way dependencies checked at configure time, sanitizers, CI on macOS, Linux and Windows |
| `--setup-ai` | adds the AI environment to the current folder, keeping existing files |
| `--add backend\|web\|mobile` | run at a monorepo root: one more app in `apps/`, linked to `contracts`, rules updated |
| `-h`, `--help` | every option |
| `-v`, `--version` | the version |

<details>
<summary><b>Options that answer the questions</b></summary>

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

</details>

## Contributing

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

```bash
npm test
```

The presets are proven by creating a real project and running its check.

## Third-party skills

The skills in `ai/skills/` belong to their authors. [`ai/skills.lock.json`](ai/skills.lock.json) names the source
repository of each one.

## License

[MIT](LICENSE). It does not cover `ai/skills/`: each skill keeps its author's terms.
