# Authentication

The API owns sessions. The web app keeps no token: the browser holds `httpOnly` cookies.

## Rules

- Everything auth lives in `features/auth`. The signed-in user is `useMe()`; never copy it into a store.
- Protected pages go under `routes/_app/` (guard: `requireSession`). Sign-in pages go under `routes/_auth/`.
- A guard is navigation only. The API checks every request.
- `apiClient` sends the CSRF header and refreshes once on a 401. Do not handle tokens anywhere else.
- A `next` parameter is used only when `isLocalPath` accepts it.
- In TanStack Start the guarded layouts have `ssr: false`: the cookie belongs to the API.

## Deploying

Cookies are host-only and `SameSite=Lax`. Serve the web app and the API from one host (proxy `/v1` to the API), or
the browser will not give the web app the CSRF cookie.
