# 008 - Verify and archive plan

**Status:** pending

Back to [plan](../plan.md).

## Prerequisites

- [001 - Extract workspace switcher sheet](001-extract-workspace-switcher-sheet.md)
- [002 - Reorder tabs and remove Overview](002-reorder-tabs-and-remove-overview.md)
- [003 - Add Workspace tab](003-add-workspace-tab.md)
- [004 - Relocate available-to-spend hero to Budgets](004-relocate-available-to-spend.md)
- [005 - Add FAB to primary tabs](005-add-fab-to-primary-tabs.md)
- [006 - Update tests and docs](006-update-tests-and-docs.md)
- [007 - Update relevant documentation](007-update-relevant-documentation.md)

## Goal

Audit the plan and every task, confirm required verification has passed, then archive the plan folder.

## Audit gate (must pass before moving)

1. Every task file in `tasks/` has `**Status:** done`.
2. Every required verification in tasks 001–007 has passed, including `pnpm --filter @expense/mobile typecheck`, `pnpm --filter @expense/mobile lint`, and `pnpm --filter @expense/mobile test`.
3. The traceability table in [plan.md](../plan.md) maps AC1–AC7 and the documentation criterion to passing verification.

If any check fails, keep the plan in `new/`, correct statuses or resolve the remaining work, and do not move the folder.

## Archive steps (only after the gate passes)

1. Set this task to `done` and the plan to `completed`.
2. Move `docs/copilot_plans/new/navigation-tab-baseline/` to `docs/copilot_plans/completed/navigation-tab-baseline/`.
3. Verify all relative links in `plan.md` and task files still resolve. No other plans link to this folder, so no incoming links need rewriting.

## Completion criteria

- Gate passed and plan moved to `completed/`.
- Links verified after the move.
