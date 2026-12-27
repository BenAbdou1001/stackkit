---
name: expo-feature
description: The feature shape of this mobile app: generator, api files, barrels, thin screens and tests. Use when adding or changing a mobile feature.
---

# Mobile feature

Read [feature modules](../../../guides/mobile/feature-modules.md) and [architecture](../../../guides/mobile/architecture.md).

1. `pnpm new:feature <name>`; never create folders by hand.
2. Wire types, mappers, then queries and mutations.
3. Components inside the feature; export only through `index.ts`; a thin screen composes them.
4. Tests per [testing](../../../guides/mobile/testing.md).
