# HTTP routing

- URI versioning: every route is under `/v1` (`@Controller({ version: '1', path: '/<module>' })`).
- Two access scopes, each a router module: **public** (every route `@AppPublic({ reason })`) and **user** (signed in). A route's
  scope decides the controller file: `<m>.public.controller.ts` or `<m>.user.controller.ts` (**checked**). The router module
  registers only its own scope (**checked**).
- Path style: `/<module>/<verb>[/:id]` (`list`, `get`, `create`, `update`, `delete`, plus domain verbs such as `cancel`).
- Controllers take validated DTOs and the signed-in user, call one HTTP-service method and return its result.
- Every response body is `{ data }`; a paged list is `{ data, total, page, pageSize }`. Every error is the envelope in
  [exceptions](exceptions.md).
- Status codes: 200 reads and actions, 201 creates, 204 empty responses.
- Dates without a time are `YYYY-MM-DD`; instants are ISO-8601 UTC.
- Rate limits: the throttler guard is global; sign-in routes get a stricter limit.

## Endpoints

Keep this table current: it is what the clients are written against. Scope **P** = public, **U** = signed in.

| Method | Path | Scope | Does | Issue |
| --- | --- | --- | --- | --- |
