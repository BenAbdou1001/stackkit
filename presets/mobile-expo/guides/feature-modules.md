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
├── components/          OrderListScreen.tsx, OrderRow.tsx, index.ts
├── hooks/ stores/ lib/  when needed
├── types/index.ts       UI types
└── index.ts             the public API (barrel)
```

`api/*`, `components/index.ts`, `types/index.ts` and `index.ts` are required (**checked**). The barrel exports components,
keys, query options and hooks, and UI types; never `service.ts` or `mappers.ts`.

```tsx
// app/orders/index.tsx: a screen only composes
import { OrderListScreen } from '@/features/orders'

export default function OrdersRoute() {
  return <OrderListScreen />
}
```

After generating: replace the placeholder path and type in `service.ts`, write the real mapper and its test, then the
components and the screen.
