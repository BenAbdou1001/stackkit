# Testing

| Kind | Tool | Covers |
| --- | --- | --- |
| unit | Vitest | mappers, pure helpers, guards, the API client |
| component | Testing Library + msw | what the person sees and does |
| end to end | Playwright (when the owner adds it) | the critical flows |

Specs live in `tests/`, mirroring `src/`. Mappers and the API client must have one (**checked**).

```ts
// tests/features/orders/api/mappers.test.ts
it('marks an open order as cancellable', () => {
  expect(toOrder({ id: 'a', totalCents: 1250, status: 'open' })).toMatchObject({ isOpen: true })
})

// a component test: fake the network, not the client
server.use(
  http.get('*/v1/orders/list', () => HttpResponse.json({ data: [], total: 0, page: 1, pageSize: 20 })),
)

render(
  <QueryClientProvider client={new QueryClient()}>
    <OrderList filters={{}} />
  </QueryClientProvider>,
)

expect(await screen.findByText('No orders yet')).toBeInTheDocument()
```

## Rules

- Fake the network with msw (`tests/mocks/server.ts`), never by mocking `apiClient` or a hook.
- Query by role and accessible name; drive with `userEvent`. No test ids when a role works, no snapshot walls.
- A view's loading, empty, error and success states are covered.
- One behaviour per test; a test fails without the change it proves.

Skills `vitest`, `playwright-best-practices`.
