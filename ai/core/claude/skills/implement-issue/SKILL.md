---
name: implement-issue
description: Implement a ticket from GitHub, Linear, Jira or ClickUp end to end: read it, check its blockers, plan, branch, build with the generators, test, run the gate, report. Use when asked to implement or work on an issue or ticket.
---

# Implement an issue

1. **Read** the ticket from [the tracker](../../../guides/general/issues.md#tracker). Note Scope, Out of scope, Acceptance criteria and blockers. A blocker that is not merged: stop and
   tell the owner. Anything ambiguous or in conflict with a guide: ask before writing code.
2. **Guides.** Load the `engineering-guides` skill and read the guides of each layer you will touch.
3. **Plan.** List files (through the generators), rules and one test per acceptance criterion. Keep to what the issue asks.
4. **Branch.** `git switch develop && git pull && git switch -c feat/<id>-<slug>`.
5. **Build** with the generators named in `AGENTS.md`.
6. **Test** each acceptance criterion.
7. **Gate.** Run the check command, then `/check`. Never disable a rule, skip a test or edit a protected file to get green.
8. **Report** per acceptance criterion, what was not done and why, and anything outside scope as a proposed issue.

Commit, push and open the PR only when the owner asks ([git-and-commits](../../../guides/general/git-and-commits.md)).
