# Mobile architecture

Expo with Expo Router, TanStack Query, Zod, axios, NativeWind and react-native-reusables, plus the libraries in `package.json`. Rules marked
**checked** fail `pnpm check:arch` or the linter.

## 1. Folders

```
app/                         thin screens and layouts only (Expo Router)
src/
├── features/<feature>/      self-contained: api/ components/ hooks/ stores/ lib/ types/ index.ts
├── shared/
│   ├── components/ui/       react-native-reusables primitives, added with their CLI
│   ├── components/common/   Screen, EmptyState and other composed components
│   ├── hooks/ stores/ types/
│   └── lib/                 api-client.ts, env.ts, query-client.ts, secure-store.ts (with sign-in)
└── integrations/            third-party wiring (the Query provider)
tests/                       mirrors src/
e2e/                         Maestro flows
```

## 2. Dependency rules (checked)

| From | May use | Never |
| --- | --- | --- |
| `app/` | feature barrels `@/features/<name>`, `shared/` | a feature's internals, `useQuery`, `useMutation`, `apiClient` |
| `features/<a>/` | its own files, `shared/`, the wire types | another feature: move shared code to `shared/` |
| `shared/` | other `shared/` | `features/` |
| any file | `apiClient` only in `features/<f>/api/service.ts` | `axios` outside `api-client.ts`, raw `fetch` |
| navigation | `expo-router` | `@react-navigation/*` |
| storage | `expo-secure-store` through `shared/lib/secure-store.ts` | tokens in AsyncStorage, `localStorage` |
| env | `EXPO_PUBLIC_*` | secrets: the bundle is public |

## 3. Data flow

```
screen (app/) ─► feature component ─► useX() ─► queries.ts ─► service.ts ─► apiClient ─► API
                                                  └─ select: mappers.ts (wire type ─► UI type)
component ─► useVerbX() ─► mutations.ts ─► service.ts, then invalidate keys
```

## 4. Fixed stack (checked)

Not allowed: Redux, MobX, Jotai, Recoil, Valtio, SWR, other UI kits (Paper, NativeBase, Gluestack, Tamagui, UI Kitten,
Elements), styled-components, Emotion, Unistyles, ky, got, node-fetch, apisauce, Yup, Valibot, Joi, moment, React Navigation
packages. A new dependency needs the owner.
