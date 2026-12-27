---
name: nest-module
description: The NestJS module shape of this project: generator, three Nest modules, layer jobs, exceptions and tests. Use when adding or changing an API module.
---

# NestJS module

Read [how-to](../../../guides/backend/how-to-add-a-module.md) and [architecture](../../../guides/backend/architecture.md).

1. `pnpm new:module <name>`; never create folders by hand.
2. Controller: route and decorators. HTTP service: mapping. Domain: rules and exceptions. Repository: queries.
3. Status codes and exceptions per [exceptions](../../../guides/backend/exceptions.md).
4. Tests per [testing](../../../guides/backend/testing.md).
