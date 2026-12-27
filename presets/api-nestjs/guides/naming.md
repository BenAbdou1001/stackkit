# Naming

All rows are **checked** except database columns and routes.

| Thing | Rule | Example |
| --- | --- | --- |
| Module folder | kebab-case, plural for entities | `orders`, `order-lines` |
| File | `<module>.<qualifier?>.<role>.ts`, role from the closed list in the checker | `orders.cancel.request.dto.ts` |
| Class | PascalCase + role | `OrdersDomain`, `OrdersRepository`, `OrdersUserController` |
| Interface / type in `interfaces/` | `I` prefix | `IOrders`, `IOrdersRepository` |
| Enum | `Enum` prefix, camelCase keys | `EnumOrdersStatusCodeError.notOpen` |
| Constant | PascalCase | `OrdersMaxLines = 50` |
| Table export | camelCase + `Table` | `orderLinesTable` |
| DB table / column | snake_case, plural tables | `order_lines.order_id` |
| Route | `/v1/<module>/<verb>` | `/v1/orders/cancel/:id` |
| Wire fields | camelCase | `createdAt`, `totalCents` |

Roles: `domain`, `service`, `repository`, `controller`, `guard`, `decorator`, `interceptor`, `filter`, `middleware`, `pipe`,
`processor`, `indicator`, `factory`, `validation`, `util`, `queue`, `cache`, `dto`, `module`, `enum`, `constant`, `interface`,
`exception`, `contract`, `config`, `table`, `strategy`.
