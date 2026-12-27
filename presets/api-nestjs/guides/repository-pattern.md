# Repository pattern

A repository is the only code that queries a module's tables.

```ts
// interfaces/orders.repository.interface.ts
export interface IOrdersRepository {
    findManyByUser(userId: string, params: IPaginationOffsetParams): Promise<IResponsePaginationReturn<IOrders>>;
    findOneById(userId: string, id: string): Promise<IOrders | null>;
    create(userId: string, values: IOrdersCreate, tx?: IDatabaseTransactionClient): Promise<IOrders>;
    /** false = the line already exists */
    insertLine(userId: string, line: IOrdersLineCreate, tx?: IDatabaseTransactionClient): Promise<boolean>;
}

// repositories/orders.repository.ts
@Injectable()
export class OrdersRepository implements IOrdersRepository {
    constructor(private readonly databaseService: DatabaseService) {}

    async insertLine(userId: string, line: IOrdersLineCreate, tx?: IDatabaseTransactionClient): Promise<boolean> {
        const rows = await (tx ?? this.databaseService.client)
            .insert(orderLinesTable)
            .values({ ...line, userId })
            .onConflictDoNothing()
            .returning({ orderId: orderLinesTable.orderId });
        return rows.length === 1;
    }
    // …
}
```

## Rules

1. Class `<M>Repository implements I<M>Repository`; the interface lives in `interfaces/` (**checked**). Domains and services get
   no header interface (**checked**).
2. **Every method on user data takes `userId` first and filters on it.** A method used only by a background job says so in its
   name (`findDueDeliveries`). The generated scaffold has no owner column: add it with the table.
3. Returns rows (`InferSelectModel`) or `null` / `boolean` / counts. Never throws (**checked**); the domain turns `null` into
   `XNotFoundException` and `false` into a conflict exception.
4. Uses the SQL-like builder (`select().from().where()`), never the relational query API (**checked**).
5. Accepts an optional transaction client; the **domain** opens the transaction (`DatabaseService.withTransaction`).
6. Prefers one statement over read-then-write: `onConflictDoNothing`, conditional `update … where … returning`,
   `insert … returning`.
7. Every list is bounded by pagination or a date range and uses an index.
8. Never injects another repository or a domain (**checked**). Data of another module comes through that module's domain.

Related: [database-drizzle](database-drizzle.md), [architecture](architecture.md), [testing](testing.md).
Skills: `drizzle-orm-patterns`, `supabase-postgres-best-practices`.
