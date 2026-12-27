# Backend architecture

One NestJS application serving every client over REST (`/v1`). Stack: **NestJS 12**, **Drizzle ORM** on **PostgreSQL 17** (`pg`),
**Zod**, `@nestjs/throttler`, `@nestjs/swagger` (development only), **Vitest**. Rules marked **checked** fail `pnpm check:arch`.

## 1. Tiers

| Tier | Folder | May import | Never imports |
| --- | --- | --- | --- |
| framework | `src/app` (guards, filters, interceptors, exceptions, decorators, env schema) | `src/common`, `src/configs` | feature modules |
| configs | `src/configs` (one `registerAs` per concern) | the env schema | anything else |
| kit (tier 1) | `src/common/<kit>` (database, request, response, pagination, and any infrastructure you add) | `src/app`, `src/configs`, other kits | `src/modules` (**checked**) |
| router | `src/router` (one module per access scope) | modules' http modules and controllers | |
| feature | `src/modules/<module>` | kits, other modules' **domain modules** | other modules' repositories, services, controllers, tables (**checked**; tables may reference other tables) |

## 2. Module layout

```
src/modules/orders/
├── orders.repository.module.ts · orders.domain.module.ts · orders.http.module.ts
├── controllers/   orders.user.controller.ts, orders.public.controller.ts
├── services/      orders.http.service.ts
├── domains/       orders.domain.ts
├── repositories/  orders.repository.ts
├── interfaces/    orders.interface.ts, orders.repository.interface.ts
├── tables/        orders.table.ts
├── dtos/          orders.dto.ts, request/…, response/…
├── enums/         orders.status-code.enum.ts
├── exceptions/    orders.not-found.exception.ts
├── constants/     orders.constant.ts
└── utils/         orders.util.ts
```

`domains`, `interfaces`, `dtos`, `enums` and `exceptions` are required (**checked**). A module with a table has a repository
(**checked**). A module that only composes other modules owns neither.

## 3. Request flow

`Controller → HTTP service → Domain → Repository → DatabaseService (Drizzle)`. One worked example, cancelling an order:

```ts
// controllers/orders.user.controller.ts: route and decorators only (checked: no logic, no try/catch)
@Post('/cancel/:id')
@ApiSuccessResponse('Cancel one of my open orders', OrdersSchema, 200)
async cancel(
    @AppUser() user: IAppRequestUser,
    @Param({ schema: OrdersIdRequestSchema }) params: OrdersIdRequestDto,
    @Body({ schema: OrdersCancelRequestSchema }) body: OrdersCancelRequestDto,
): Promise<IResponseReturn<OrdersDto>> {
    return this.ordersHttpService.cancel(user.id, params.id, body);
}

// services/orders.http.service.ts: request DTO → domain → response DTO (checked: throws nothing, no database)
async cancel(userId: string, id: string, body: OrdersCancelRequestDto): Promise<IResponseReturn<OrdersDto>> {
    const order = await this.ordersDomain.cancel(userId, id, body.reason);
    return { data: this.ordersUtil.mapDto(order) };
}

// domains/orders.domain.ts: every rule, the only place that throws and opens transactions
async cancel(userId: string, id: string, reason: string): Promise<IOrders> {
    const order = await this.getOne(userId, id);                       // OrdersNotFoundException
    if (!this.ordersUtil.isOpen(order)) throw new OrdersNotOpenException();
    return this.databaseService.withTransaction(async tx => {
        await this.ordersRepository.insertEvent(userId, { orderId: id, type: 'cancelled', reason }, tx);
        const cancelled = await this.ordersRepository.markCancelled(userId, id, tx);
        if (!cancelled) throw new OrdersNotOpenException();           // lost a race
        return cancelled;
    });
}

// repositories/orders.repository.ts: its own tables only, filtered by the owner, throws nothing
async markCancelled(userId: string, id: string, tx?: IDatabaseTransactionClient): Promise<IOrders | null> {
    const rows = await (tx ?? this.databaseService.client)
        .update(ordersTable)
        .set({ status: 'cancelled', updatedAt: new Date() })
        .where(and(eq(ordersTable.id, id), eq(ordersTable.userId, userId), eq(ordersTable.status, 'open')))
        .returning();
    return rows[0] ?? null;
}
```

| Layer | Does | Never |
| --- | --- | --- |
| Controller | route, validation decorators, the signed-in user, Swagger docs | logic, `try/catch`, repositories or domains (**checked**) |
| HTTP service | map request DTO → domain call → response DTO | `throw`, database, repositories (**checked**) |
| Domain | rules, invariants, transactions, cross-module calls through other domains | queries (`.client`), response DTOs (**checked**) |
| Repository | Drizzle queries on its own tables, filtered by the owner | `throw`, other repositories, domains (**checked**) |
| Util | pure functions (mapping, calculations) | IO, `throw` (returns results) (**checked**) |

## 4. Dependencies between modules

One way only, as listed in [module-map](module-map.md). A cycle means the boundary is wrong; `forwardRef` is never the fix
(**checked**). A module that composes others owns no table and no repository.

## 5. Fixed stack (checked)

Not allowed: other ORMs (Prisma, TypeORM, Mongoose, Sequelize, MikroORM, Knex), Redis clients and BullMQ, class-validator,
class-transformer, Joi, Yup, Valibot, drizzle-zod (write Zod by hand), Passport and its strategies, `@nestjs/jwt`,
`jsonwebtoken` (use `jose`), bcrypt/bcryptjs/argon2 (`node:crypto` scrypt), axios/got/node-fetch (global `fetch`),
google-auth-library, cookie-parser, express-session, lodash, moment. A new dependency needs the owner.

Related: [nest-wiring](nest-wiring.md), [repository-pattern](repository-pattern.md), [dto-validation](dto-validation.md),
[exceptions](exceptions.md), [code-style](code-style.md). Skills `nestjs-best-practices` and `api-and-interface-design` add depth;
the guides win where they differ (Zod, not class-validator; repositories, not services querying).
