# Naming and style

| Thing | Rule | Example |
| --- | --- | --- |
| Component file | PascalCase, one per file (**checked**) | `OrderRow.tsx` |
| Every other file | kebab-case (**checked**) | `format-money.ts` |
| Hook file | `use-<name>` (**checked**) | `use-order-filters.ts` |
| Store file | `<name>-store.ts` (**checked**) | `order-draft-store.ts` |
| Screen file | Expo Router naming in `app/` | `orders/[id].tsx` |
| Props interface | `<Component>Props` | `OrderRowProps` |
| Callbacks | prop `onX`, handler `handleX` | `onPress` |
| Booleans | `is` / `has` / `can` | `isOpen` |
| Query hook / options | `useX` / `xOptions` | `useOrdersList`, `ordersListOptions` |
| Mapper | `to<UiType>` | `toOrder` |

- Prettier: no semicolons, single quotes, trailing commas.
- Default exports only for screens and config files. Barrels are `index.ts` and `components/index.ts` only.
- No `console`. Comments explain why. A `TODO` names its issue.
