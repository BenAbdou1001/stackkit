---
description: Create a C++ library or program with the generator
---

Create what the person asked for: $ARGUMENTS

1. Read `guides/cpp/architecture.md` and confirm it belongs in a new library or program rather than an existing one.
2. Name the libraries it may use. A new arrow between existing libraries needs the owner.
3. Run `node scripts/new-module.mjs <lib|app> <name> [libraries]`.
4. Write the code and its test, then run `sh scripts/check.sh` and report the result.
