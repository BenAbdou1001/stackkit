# Database (Drizzle)

- Schema: `src/modules/<m>/tables/<m>.<name>.table.ts`, one export `<camel>Table` per table, snake_case columns. A table file
  imports only `drizzle-orm` and other tables (foreign keys, following the module dependencies) (**checked**).
- Migrations: change the table, then `pnpm db:generate`. Generated SQL in `drizzle/` is committed. **Never edit an applied
  migration**; fix forward with a new one. `drizzle-kit push` is never used on a shared database.
- Apply: `pnpm db:migrate` (also on deploy).
- Seeds are idempotent and run by hand, never at boot.
- Primary keys are `uuid` (`defaultRandom()`), except join tables keyed by their parents.
- `created_at` / `updated_at` are `timestamptz not null default now()` on every entity table. Instants are `timestamptz` (UTC),
  calendar days are `date`.
- Every user-owned row carries `user_id` (`on delete cascade`) and every query filters on it.
- No floats for money or durations: integer cents, integer minutes or seconds.
- Every list query is bounded; every hot path has an index; uniqueness is a constraint, not only a check in code.
- `drizzle-orm` is imported only by repositories, tables and `src/common/database` (**checked**).
- Integration tests run against the `postgres_test` service (port 5433, database name ends in `_test`).

## Tables by module

One table belongs to exactly one module. List each new table here: columns, constraints, indexes.
