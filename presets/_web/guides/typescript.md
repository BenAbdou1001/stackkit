# TypeScript

- Strict mode; no `any`, no non-null `!` (**checked**), no `@ts-ignore`. `import type` for types (**checked**).
- **Wire types stop at the mappers.** Components see UI types only, so an API change is absorbed in one place.
- Data from outside (URL, storage, env, `postMessage`) is `unknown` until Zod parses it.
- Model variants as discriminated unions; no TypeScript `enum`. Derive unions from `as const` arrays.

```ts
export const orderStatuses = ['open', 'shipped', 'cancelled'] as const
export type OrderStatus = (typeof orderStatuses)[number]

export type PaymentView =
  | { kind: 'paid'; paidOn: string }
  | { kind: 'due'; dueOn: string }

export function paymentLabel(payment: PaymentView): string {
  switch (payment.kind) {
    case 'paid':
      return `Paid on ${payment.paidOn}`
    case 'due':
      return `Due on ${payment.dueOn}`
    default:
      return payment satisfies never
  }
}
```

| Instead of | Write |
| --- | --- |
| `value as Order` | a Zod parse, or a type guard |
| `order!.id` | handle the missing case |
| `isLoading`, `isError`, `data?` flags of your own | one discriminated union |
| `fn(a, b, c, d)` | `fn({ a, b, c, d })` past three parameters |
| `duration: number` | `durationMinutes: number` (units in the name) |

- Exported functions have explicit return types when the shape is part of a contract.
- A file stays readable: split it past roughly 200 lines.

Related: [naming-and-style](naming-and-style.md). Skill `typescript-advanced-types`.
