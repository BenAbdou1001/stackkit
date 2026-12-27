# Naming

| Thing | Rule | Example |
| --- | --- | --- |
| Module | PascalCase, plural (**checked**: PascalCase) | `Orders` |
| Action | verb phrase (**checked**) | `CancelOrder` |
| Controller | `<Noun>Controller` in `Api/V1` (**checked**) | `OrderController` |
| Request | `<Verb><Noun>Request` (**checked**: suffix) | `CancelOrderRequest` |
| Resource | `<Noun>Resource` or `Collection` (**checked**) | `OrderResource` |
| Exception | `<Module>Exception` (**checked**: suffix) | `OrdersException` |
| Policy | `<Model>Policy` (**checked**: suffix) | `OrderPolicy` |
| Model / table | singular / plural snake_case | `OrderLine` / `order_lines` |
| Column, resource key | snake_case | `total_cents` |
| Route | `/v1/<module>/<verb>` | `/v1/orders/cancel/{order}` |
| Test | `<Subject>Test.php` (**checked**) | `CancelOrderTest.php` |
