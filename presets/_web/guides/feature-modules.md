# Feature modules

Create every feature with `pnpm new:feature <kebab-name>`. Never create the folders by hand.

```
features/orders/
├── api/
│   ├── keys.ts          query keys
│   ├── service.ts       HTTP calls, the only file using apiClient
│   ├── mappers.ts       wire type → UI type
│   ├── queries.ts       queryOptions + useQuery hooks
│   └── mutations.ts     useMutation hooks
├── components/          OrderList.tsx, OrderRow.tsx, index.ts
├── hooks/               use-order-filters.ts          (when needed)
├── stores/              order-draft-store.ts          (when needed)
├── lib/                 pure functions, Zod schemas   (when needed)
├── types/index.ts       UI types
└── index.ts             the public API (barrel)
```

`api/*`, `components/index.ts`, `types/index.ts` and `index.ts` are required (**checked**).

## The barrel

`index.ts` exports what routes need: components, `ordersKeys`, the query options and hooks, UI types. It **never** exports
`service.ts` or `mappers.ts`.

```ts
export * from './components'
export { ordersKeys } from './api/keys'
export { ordersListOptions, useOrdersList } from './api/queries'
export type { Order } from './types'
```

## Rules

- One feature is one product area. Two features that need each other are one feature, or the shared part moves to
  `src/shared`.
- A route composes features; features never compose each other (**checked**).
- After generating: replace the placeholder path and type in `service.ts`, write the real mapper and its test, then the
  components and the route.

Related: [architecture](architecture.md), [data-fetching](data-fetching.md).
