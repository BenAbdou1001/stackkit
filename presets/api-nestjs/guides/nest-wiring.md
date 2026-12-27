# Nest wiring

Every feature module is **three Nest modules**, created by the generator:

```ts
// orders.repository.module.ts: repositories only, imports nothing (checked)
@Module({ controllers: [], providers: [OrdersRepository], exports: [OrdersRepository], imports: [] })
export class OrdersRepositoryModule {}

// orders.domain.module.ts: domain and utils; imports its repository module and other modules' DOMAIN modules
@Module({
    controllers: [],
    providers: [OrdersDomain, OrdersUtil],
    exports: [OrdersDomain, OrdersUtil],
    imports: [OrdersRepositoryModule, ProductsDomainModule],
})
export class OrdersDomainModule {}

// orders.http.module.ts: HTTP service; imports its domain module
@Module({ controllers: [], providers: [OrdersHttpService], exports: [OrdersHttpService], imports: [OrdersDomainModule] })
export class OrdersHttpModule {}
```

## Rules

- Feature modules keep `controllers: []` (**checked**). Controllers are registered only in the router scope modules, together with
  their http module (**checked**):
  - `src/router/http/router.http.public.module.ts`: routes without a user (`@AppPublic({ reason })` on every route, **checked**);
  - `src/router/http/router.http.user.module.ts`: signed-in routes (present once the app has sign-in).
- A repository module is imported only by its own domain module (**checked**). Another module needs data → import its
  **domain module**.
- Kits in `src/common` are exported by the global `src/common/common.module.ts`: inject them anywhere without importing.
- Global providers (throttler guard, auth and permission guards, filters) are wired once in `src/app/app.module.ts`.
- When a module must tell a module that depends on it about a change (the reverse of the dependency arrow), it never imports
  that module: its domain exposes a listener (`OrdersDomain.onCancelled(listener)`) and the dependent domain subscribes in its
  `onApplicationBootstrap`. Listeners run after the change is saved; a failing listener is logged and never undoes it, so the
  subscriber keeps its own reconciliation.
- When a module must **read** from a module that depends on it: its domain exposes a `use…(lookup)` setter and the dependent
  domain registers the lookup in `onApplicationBootstrap`. Without a registered lookup the reader falls back to a documented
  default.
- Empty `providers: []` means the module should not exist (**checked**).

Related: [architecture](architecture.md), [how-to-add-a-module](how-to-add-a-module.md).
