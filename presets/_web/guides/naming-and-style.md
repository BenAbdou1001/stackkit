# Naming and style

| Thing | Rule | Example |
| --- | --- | --- |
| Component file | PascalCase, one per file (**checked**) | `OrderRow.tsx` |
| Every other file | kebab-case (**checked**) | `format-money.ts` |
| Hook file | `use-<name>` (**checked**) | `use-order-filters.ts` |
| Store file | `<name>-store.ts`, hook `use<Name>Store` (**checked**: file) | `order-draft-store.ts` |
| Props interface | `<Component>Props` | `OrderRowProps` |
| Callbacks | prop `onX`, handler `handleX` | `onCancel`, `handleCancel` |
| Booleans | `is` / `has` / `can` | `isOpen` |
| Query hook / options | `useX` / `xOptions` | `useOrdersList`, `ordersListOptions` |
| Mutation hook | `use<Verb><Noun>` | `useCancelOrder` |
| Mapper | `to<UiType>` | `toOrder` |

- Prettier: no semicolons, single quotes, trailing commas. Format, do not argue.
- Imports: packages, then `@/…` from outside the folder, then relative files of the same folder.
- No default exports outside routes and config files (**checked**). Barrels are `index.ts` and `components/index.ts` only.
- No `console` (**checked**).
- Comments explain why. A `TODO` names its issue.
