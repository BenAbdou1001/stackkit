# How to add a module

1. Check [module-map](module-map.md): the module, its tables and its dependencies are listed there or in the issue.
2. Generate it: `pnpm new:module <name>`. Add `--scope public` for routes without a user, `--no-table` for a module that
   composes others. A shared infrastructure kit: `pnpm new:module <name> --kit`.
3. The generator creates the three Nest modules (repository, domain, http), every folder, a status-code block, an example
   exception, DTOs, unit specs and an integration spec, and registers the controller in
   `src/router/http/router.http.<scope>.module.ts`.
4. Replace the placeholders: the table ([database-drizzle](database-drizzle.md)) with its owner column, the repository
   interface, the domain rules, the DTOs ([dto-validation](dto-validation.md)), the routes ([http-routing](http-routing.md)).
5. `pnpm db:generate` for the migration; commit it.
6. `pnpm check:arch`, `pnpm test`, `pnpm test:int`.
7. Add the module to [module-map](module-map.md). In a monorepo, add its wire types to the contracts package
   (`guides/general/contracts.md`).

Never create a module folder by hand.
