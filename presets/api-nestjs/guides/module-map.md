# Module map

The modules of this API, what each owns and what it may depend on. A dependency is a runtime import of another module's domain.
Arrows point one way; a cycle fails the check.

| Module | Owns (tables) | Depends on |
| --- | --- | --- |

Rules:

- Add the row before generating the module.
- One table belongs to exactly one module.
- A module that only composes others owns no table.
- When the reverse direction is needed, use a listener or a lookup setter ([nest-wiring](nest-wiring.md)).
