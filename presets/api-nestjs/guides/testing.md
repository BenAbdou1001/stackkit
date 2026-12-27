# Backend testing

| Kind | Where | Runs | Covers |
| --- | --- | --- | --- |
| unit | `test/**`, mirroring `src/` as `<file>.spec.ts` | `pnpm test` | domains (mocked repositories), utils and kits (pure rules with fixtures), HTTP services (mapping), guards, filters, pipes |
| integration | `test-int/**` as `*.int.spec.ts` | `pnpm test:int` | repositories against PostgreSQL; multi-step HTTP flows through the booted app |

Every file in `domains/`, `services/`, `utils/`, `guards/`, `pipes/`, `filters/` has a spec, and every spec has a source twin
(**checked**).

## 1. A domain unit test

```ts
describe('OrdersDomain.cancel', () => {
    const ordersRepository = { findOneById: vi.fn(), insertEvent: vi.fn(), markCancelled: vi.fn() };
    const domain = new OrdersDomain(
        ordersRepository as unknown as OrdersRepository,
        new OrdersUtil(),
        { withTransaction: vi.fn(work => work({})) } as unknown as DatabaseService,
    );

    beforeEach(() => vi.resetAllMocks());

    it('refuses an order that already shipped', async () => {
        ordersRepository.findOneById.mockResolvedValue(orderFixture({ status: 'shipped' }));

        await expect(domain.cancel('u1', 'o1', 'changed my mind')).rejects.toThrow(OrdersNotOpenException);
        expect(ordersRepository.markCancelled).not.toHaveBeenCalled();
    });
});
```

## 2. Pure rules get fixture tables

```ts
it.each([
    // subtotal in cents, expected shipping in cents
    [0, 500],
    [4_999, 500],
    [5_000, 0],
])('a %i subtotal ships for %i', (subtotal, expected) => {
    expect(shippingCents(subtotal)).toBe(expected);
});
```

Cover each boundary of a rule: just below, at, and above.

## 3. Integration tests

- Repositories run inside `withIsolatedDatabase` (rolled back after the test).
- HTTP flows boot `AppModule` against the `*_test` database with unique emails.
- Every endpoint has an isolation test: a second user gets 404 on the first user's ids, and their lists never contain the first
  user's rows.
- External services are stubbed at the kit boundary; no test calls the internet.

## 4. Time

Rules take an injected clock service; tests pin "now" with a fixed clock. `vi.useFakeTimers()` only for timer-driven code.

Related: [repository-pattern](repository-pattern.md), [architecture](architecture.md). Skill `vitest`.
