# Testing

| Kind | Tool | Covers |
| --- | --- | --- |
| unit | Jest (`jest-expo`) | mappers, pure helpers, the API client |
| component | React Native Testing Library + msw | what the person sees and does |
| end to end | Maestro (`e2e/`) | critical flows on a device |

Specs live in `tests/`, mirroring `src/`. Mappers and the API client must have one (**checked**).

```tsx
it('offers a next step when there are no orders', async () => {
  await render(<EmptyState title="No orders yet" />)

  expect(screen.getByText('No orders yet')).toBeOnTheScreen()
})
```

- `render` is async in this version of the testing library: await it.
- Fake the network with msw (`tests/mocks/server.ts`), never by mocking `apiClient`. An unhandled request fails the test.
- Query by role, label and text; `userEvent` for interaction. One behaviour per test.
- Fake timers only for timer-driven code.

Skills `react-native-testing`.
