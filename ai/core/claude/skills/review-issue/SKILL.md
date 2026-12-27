---
name: review-issue
description: Find the open pull request for a GitHub issue and review it. Use when asked to review an issue.
---

# Review an issue

1. Find the PR: `gh pr list --state open --search "<n> in:body"` (the one that says `Refs #<n>`).
2. None: tell the owner. Several: ask which.
3. Run the `review-pr` skill on it.
