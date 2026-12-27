---
name: react-feature
description: The feature shape of this web app: generator, api files, barrels, state placement and tests. Use when adding or changing a web feature.
---

# Web feature

Read [feature modules](../../../guides/frontend/feature-modules.md) and [data fetching](../../../guides/frontend/data-fetching.md).

1. `pnpm new:feature <name>`; never create folders by hand.
2. Wire types, mappers, then queries and mutations.
3. Components inside the feature; export only through `index.ts`; a thin route composes them.
4. Tests per [testing](../../../guides/frontend/testing.md).
