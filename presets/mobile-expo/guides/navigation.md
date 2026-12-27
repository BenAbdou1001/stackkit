# Navigation

Expo Router: the files in `app/` are the routes.

- Screens are thin: read the params, render a feature (**checked**: no data access in `app/`).
- Params are strings from outside (deep links): parse them with Zod before use.

```tsx
// app/orders/[id].tsx
const params = z.object({ id: z.uuid() })

export default function OrderRoute() {
  const parsed = params.safeParse(useLocalSearchParams())
  return parsed.success ? <OrderScreen id={parsed.data.id} /> : <Redirect href="/orders" />
}
```

- Signed-in and signed-out screens are separated in `app/_layout.tsx` with `Stack.Protected` (with sign-in). A guard is
  navigation only; the API protects the data.
- Navigate with `<Link>` or `router.push` / `replace`; use `replace` after sign-in or a finished flow so back does not return.
- The deep-link scheme is in `app.json`. A link never performs an action by itself: it opens a screen that asks.
- Only Expo Router: no `@react-navigation/*` imports (**checked**).

Skill `expo-router`.
