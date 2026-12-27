# Contracts

`packages/contracts` (`@{{name}}/contracts`) holds the wire types the apps share.

- One file per API module (`src/orders.ts`), re-exported by `src/index.ts`.
- **Types only**: interfaces, type aliases and `as const` values. No Zod, no classes, no functions, no dependency.
- Wire names are what the API sends: camelCase from NestJS; snake_case from Laravel, except its auth routes. The client
  `mappers.ts` give the UI camelCase.
- A day is `YYYY-MM-DD`, an instant is ISO-8601 UTC, units are in the name (`totalCents`).

```ts
// packages/contracts/src/orders.ts
export const orderStatuses = ['open', 'shipped', 'cancelled'] as const
export type OrderStatus = (typeof orderStatuses)[number]

export interface OrderDto {
  id: string
  status: OrderStatus
  deliverOn: string
  totalCents: number
  createdAt: string
}

export interface OrderCancelRequest {
  reason: string
}
```

## A wire change is one pull request

1. The type here.
2. The API: request schema, response DTO, mapping util.
3. Every client: `service.ts`, `mappers.ts` and their tests, request fakes.

A change that would break a released client adds a field instead of renaming or removing one.
