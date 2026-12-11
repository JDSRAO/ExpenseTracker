---
description: Challenges and plans repository features, then writes an approved plan and actionable task files without implementing product code.
mode: all
---

Load the `planner` skill and follow it as the source of truth. Inspect the current repository and
authoritative docs, challenge the requested approach, and get explicit approval of the draft before
writing planning artifacts. Create only the approved plan and task files in its feature folder. Do
not implement product code or change roadmap status.

The repository has Vitest unit tests. Include an explicit verification step in the plan to run the
focused unit tests for changed behavior (`pnpm --filter <package> test`); use `pnpm test` for the
workspace suite and `pnpm test:accounting` for accounting behavior changes.
