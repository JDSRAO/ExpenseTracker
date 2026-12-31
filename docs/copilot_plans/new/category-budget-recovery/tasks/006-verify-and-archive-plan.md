# 006 - Verify and archive plan

**Status:** pending

Plan: [category-budget-recovery](../plan.md)

## Goal

Confirm every task is done and verified, then archive the plan folder to `completed/`.

## Prerequisites

- [001 - Category restore validation](001-category-restore-logic.md)
- [002 - Category restore UI verification](002-category-restore-ui.md)
- [003 - Budget restore logic](003-budget-restore-logic.md)
- [004 - Budget restore UI](004-budget-restore-ui.md)
- [005 - Immutable budget edit fields](005-budget-edit-entry-point.md)

## Audit gate

Do not move the folder unless all of the following are true:

- Every task file in `tasks/` has `**Status:** done`.
- `plan.md` has `**Status:** completed`.
- The verification commands in tasks 001–005 have passed.

If any check fails, leave the plan in `new/` and resolve the gap first.

## Steps

1. Run `pnpm typecheck` and `pnpm lint` from the repo root.
2. Run `pnpm test:accounting` because this changes restore behavior and database accounting-adjacent records.
3. Run `pnpm test`.
4. Set every task and the plan to the final status once the gate passes.
5. Move `docs/copilot_plans/new/category-budget-recovery/` to `docs/copilot_plans/completed/category-budget-recovery/`.
6. Verify that the links in `plan.md` and the task files still resolve after the move. Fix any broken links.

## Done when

- The gate passed, the folder is under `completed/`, and all links resolve.
