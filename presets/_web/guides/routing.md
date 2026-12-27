# Routing

File-based TanStack Router. A route file parses the URL, prefetches and renders a feature. No logic, no markup of its own.

```tsx
// routes/orders.index.tsx
const search = z.object({
  page: z.number().int().min(1).optional().catch(undefined),
  status: z.enum(['open', 'shipped']).optional().catch(undefined),
})

export const Route = createFileRoute('/orders/')({
  validateSearch: search,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(ordersListOptions(deps)),
  pendingComponent: OrdersSkeleton,
  errorComponent: OrdersError,
  component: OrdersRoute,
})

function OrdersRoute() {
  return <OrdersPage filters={Route.useSearch()} />
}
```

## Rules

- Keep state the person can share or reload (filters, tabs, page) in **search params**, validated with Zod. `.catch()` drops a
  bad value instead of crashing.
- Guards live in a pathless layout's `beforeLoad` and `throw redirect(...)`. With sign-in: `_app/` requires a session, `_auth/`
  sends a signed-in person away. A guard is navigation only; the API protects the data.
- A return path from the URL is used only if it is a path on this site.
- Navigate with the typed `<Link to>` / `navigate({ to })`; never build URLs by string concatenation.
- Every layout has pending and error states.
- `routeTree.gen.ts` is generated: never edit it.
- **TanStack Start**: loaders also run on the server. The session cookie belongs to the API, so signed-in layouts set
  `ssr: false`. Never touch `window` or `document` at module level. **React + Vite**: everything runs in the browser.

Related: [data-fetching](data-fetching.md). Skills `tanstack-router-best-practices`, `tanstack-start-best-practices`.
