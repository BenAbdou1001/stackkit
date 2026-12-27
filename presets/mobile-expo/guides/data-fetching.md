# Server data

## 1. The API client

`shared/lib/api-client.ts` is the one axios instance: base URL from the validated env, a timeout, failures thrown as
`ApiError` (`status`, `message`, `body`). With sign-in it sends the access token as a bearer header, shares one refresh between
concurrent 401s, and ends the session only when the API refuses the refresh: being offline never signs anyone out.

## 2. The five files of a feature

```ts
// api/keys.ts
export const ordersKeys = {
  all: ['orders'] as const,
  lists: () => [...ordersKeys.all, 'list'] as const,
  detail: (id: string) => [...ordersKeys.all, 'detail', id] as const,
}

// api/service.ts: HTTP and nothing else
export const ordersService = {
  list: () =>
    apiClient.get<PaginatedResponse<OrderDto>>('/v1/orders/list').then((res) => res.data),
  cancel: (id: string) =>
    apiClient.post<ApiResponse<OrderDto>>(`/v1/orders/cancel/${id}`).then((res) => res.data.data),
}

// api/mappers.ts: wire → UI, pure and tested
export const toOrder = (wire: OrderDto): Order => ({ id: wire.id, isOpen: wire.status === 'open' })

// api/queries.ts
export const ordersListOptions = () =>
  queryOptions({
    queryKey: ordersKeys.lists(),
    queryFn: () => ordersService.list(),
    select: (page) => ({ ...page, data: page.data.map(toOrder) }),
  })
export const useOrdersList = () => useQuery(ordersListOptions())

// api/mutations.ts
export function useCancelOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => ordersService.cancel(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ordersKeys.all }),
  })
}
```

## 3. Rules

- Components use the hooks; screens in `app/` never fetch (**checked**).
- Every filter that changes the answer is part of the key.
- A mutation invalidates what it makes stale. Server data is never copied into a store.
- `shared/lib/query-client.ts` holds the defaults and refetches when the app comes to the foreground.
- No offline storage is set up. Before adding one, ask the owner; writes stay online.
- Branch on the error envelope (`module` + `statusCodeKey`), never on the message. An error view offers retry.

Skills `expo-data-fetching`, `tanstack-query-best-practices`.
