# DTO validation

Every input is validated by **Zod** at the edge; every output is a DTO.

```ts
// dtos/request/orders.create.request.dto.ts
/**
 * Validates the body of POST /v1/orders/create.
 * @public
 */
export const OrdersCreateRequestSchema = z
    .object({
        note: z.string().trim().max(500).optional(),
        deliverOn: z.iso.date(),
        lines: z
            .array(z.object({ productId: z.uuid(), quantity: z.number().int().min(1).max(99) }))
            .min(1)
            .max(50),
    })
    .refine(body => new Set(body.lines.map(line => line.productId)).size === body.lines.length, {
        message: 'A product appears once',
        path: ['lines'],
    });

/**
 * Body of POST /v1/orders/create.
 * @public
 */
export type OrdersCreateRequestDto = z.infer<typeof OrdersCreateRequestSchema>;
```

## Rules

- Inputs go through `@Body/@Query/@Param({ schema })` from `@common/request/decorators/request.decorator`, never Nest's own
  decorators (**checked**). A failure answers 422 `request.validation` with every issue (`path`, `message`).
- File naming: `dtos/request/<m>.<action>.request.dto.ts`, `dtos/<m>.dto.ts`, `dtos/response/<m>.<name>.response.dto.ts`; each
  `XSchema` exports a matching `XDto` type and carries a JSDoc ending in `@public` (**checked**).
- Rules that need no data (lengths, enums, ranges, date format, "a product appears once") live in the schema. Rules that need
  data (ownership, stock, "already exists") belong to the domain.
- Normalise at the edge: `trim()`, lower-case emails, optional empty strings to `undefined`.
- Response DTOs are built by a util (`mapDto`) from rows; no Drizzle row leaves the API.
- OpenAPI (development) is generated from the same schemas via `ApiSuccessResponse`.

Related: [http-routing](http-routing.md). Skill `zod`.
