# Security, accessibility, performance

## Security

- Sessions are `httpOnly` cookies; scripts never see a token. Never store one in browser storage.
- No `dangerouslySetInnerHTML`. External links with `target="_blank"` carry `rel="noopener noreferrer"` (**checked**).
- Only `VITE_*` variables reach the browser, and they are public: never a secret.
- Show the API's message only when it is written for people; never a stack trace or a raw body.
- Hiding a button is not permission: the API checks.

## Accessibility (WCAG 2.2 AA)

| Need | Rule |
| --- | --- |
| keyboard | everything reachable and operable, visible focus, logical order |
| names | every control has a label; icon buttons have `aria-label` (**checked**: labels, alt text) |
| errors | next to the field, announced, linked with `aria-describedby` |
| dialogs | use the shadcn primitives: they trap and restore focus |
| contrast | 4.5:1 text, 3:1 large text and controls |
| targets | at least 24px, 44px for primary touch actions |
| motion | respect `prefers-reduced-motion` |
| language | `lang` and `dir` set on `<html>` |

## Performance

- Budgets: LCP under 2.5s, INP under 200ms, CLS under 0.1.
- Routes are code-split by the router; load heavy widgets lazily.
- Skeletons and images reserve their size.
- Prefetch in loaders; avoid request waterfalls (`Promise.all` for independent queries).

Skills `accessibility`, `vercel-react-best-practices`.
