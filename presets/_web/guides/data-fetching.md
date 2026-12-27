# Server data

## 1. The API client

`shared/lib/api-client.ts` is the one axios instance: base URL from the validated env, `withCredentials`, and every failure
thrown as `ApiError` (`status`, `message`, `body` = the API's error envelope). Configure it there; never create a second one.
With sign-in it also sends the CSRF header on mutations, shares one refresh between concurrent 401s, retries once, and sends the
person to `/login?expired=1` when the session is gone.

## 2. The five files of a feature

```ts
// api/keys.ts: hierarchical, so one prefix invalidates a family
export const ordersKeys = {
  all: ['orders'] as const,
  lists: () => [...ordersKeys.all, 'list'] as const,
  list: (filters: OrderFilters) => [...ordersKeys.lists(), filters] as const,
  detail: (id: string) => [...ordersKeys.all, 'detail', id] as const,
}

// api/service.ts: HTTP and nothing else
export const ordersService = {
  list: (filters: OrderFilters) =>
    apiClient
      .get<PaginatedResponse<OrderDto>>('/v1/orders/list', { params: filters })
      .then((res) => res.data),
  cancel: (id: string, body: OrderCancelRequest) =>
    apiClient.post<ApiResponse<OrderDto>>(`/v1/orders/cancel/${id}`, body).then((res) => res.data.data),
}

// api/mappers.ts: wire → UI, pure and tested
export const toOrder = (wire: OrderDto): Order => ({
  id: wire.id,
  total: formatMoney(wire.totalCents),
  isOpen: wire.status === 'open',
})

// api/queries.ts: options are shared by loaders and hooks
export const ordersListOptions = (filters: OrderFilters) =>
  queryOptions({
    queryKey: ordersKeys.list(filters),
    queryFn: () => ordersService.list(filters),
    select: (page) => ({ ...page, data: page.data.map(toOrder) }),
  })

export const useOrdersList = (filters: OrderFilters) => useQuery(ordersListOptions(filters))

// api/mutations.ts: invalidate exactly what changed
export function useCancelOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => ordersService.cancel(id, { reason }),
    onSuccess: (_, { id }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ordersKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: ordersKeys.detail(id) }),
      ]),
  })
}
```

`ApiResponse` and `PaginatedResponse` are the API's two success shapes (`{ data }` and `{ data, total, page, pageSize }`).

## 3. Rules

- Components use the hooks of `queries.ts` / `mutations.ts`; they never call the service.
- Route loaders prefetch with `ensureQueryData(options)`; components read with the hook and the **same** options.
- Every filter that changes the answer is part of the key.
- A mutation invalidates every key it makes stale, across features too (through their exported keys, from the route).
- `setQueryData` when the response already is the new data. Optimistic updates only for instant controls, with rollback in
  `onError` and invalidation in `onSettled`.
- Set `staleTime` on purpose: the default refetches on every mount.
- Branch on the error envelope (`module` + `statusCodeKey`), never on the message. An error view offers retry.

Related: [feature-modules](feature-modules.md), [routing](routing.md). Skill `tanstack-query-best-practices`.
