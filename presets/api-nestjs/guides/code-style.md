# Backend code style

- TypeScript strict; no `any`, no non-null `!` (**checked** by oxlint), no `@ts-ignore`. Types come from Zod (`z.infer`) and
  Drizzle (`InferSelectModel` / `InferInsertModel`); a shape is never written twice.
- Path aliases only, never relative imports (**checked**): `@app/*`, `@common/*`, `@configs/*`, `@modules/*`, `@router/*`,
  `@test/*`, `@testint/*`. Node built-ins with `node:` (**checked**).
- Prettier: 4 spaces, single quotes, trailing commas, `arrowParens: avoid` (`.prettierrc`).
- One class per file; **private methods above public ones** (**checked**); an injected field is named after its class
  (**checked**).
- No default exports outside `src/configs` (**checked**); no `console`, use the Nest `Logger` (**checked**); no `process.env`
  outside `src/configs` (**checked**); no `Math.random`, use `node:crypto` (**checked**).
- Pure rules are plain functions in `utils/` or a kit, with no Nest or IO, so they are tested with fixtures alone.
- JSDoc on exported DTOs, enums, exceptions, constants, contracts and decorators ends with `@public` (**checked**). Banned tags:
  `@param`, `@returns`, `@example`, `@throws`, `@remarks`, `@template` (**checked**): the types say it.
- Comments explain why. `NOTE` / `HACK` / `XXX` are banned (**checked**). A `TODO` names its issue (`// TODO(#12): …`).
- Errors: domains throw typed exceptions; nothing else throws. `catch` only to translate an external failure into one.
- Async: every promise is awaited or returned (**checked**: `no-floating-promises`); independent work runs with `Promise.all`.
- Time: rules never call `new Date()` or `Date.now()`; they take "now" from an injected clock service in `src/common/clock`
  (shipped with sign-in; otherwise create it with `pnpm new:module clock --kit`), so tests can pin it.

| Good | Bad |
| --- | --- |
| `if (!order) { throw new OrdersNotFoundException(); }` | `if (!order) throw new NotFoundException('order')` |
| `const [orders, totals] = await Promise.all([...])` | two sequential awaits of independent reads |
| `totalCents: number` | `total: number` (floating-point money) |

Related: [naming](naming.md), [architecture](architecture.md). Skills: `typescript-advanced-types`, `nestjs-best-practices`.
