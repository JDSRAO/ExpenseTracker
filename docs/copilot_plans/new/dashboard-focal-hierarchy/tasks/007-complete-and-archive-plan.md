**Status:** pending

# 007 - Complete and Archive Plan

[Back to plan](../plan.md)

## Dependencies

- [001 - Audit dashboard hierarchy](001-audit-dashboard-hierarchy.md)
- [002 - Add dashboard primitives](002-add-dashboard-primitives.md)
- [003 - Recompose populated dashboard](003-recompose-populated-dashboard.md)
- [004 - Recompose dashboard states](004-recompose-dashboard-states.md)
- [005 - Update dashboard tests](005-update-dashboard-tests.md)
- [006 - Verify dashboard hierarchy](006-verify-dashboard-hierarchy.md)

## Goal

Audit this plan and every task, complete required verification, and archive the folder only after
the audit passes.

## Completion gate

1. Verify every task file is `done`.
2. Verify [plan.md](../plan.md) is `completed`.
3. Confirm UI, mobile, accounting, typecheck, lint, and workspace verification passed.
4. If any task is blocked or required verification is missing or failed, keep the plan under
   `docs/copilot_plans/new/dashboard-focal-hierarchy/` and correct the status or blocker.
5. When all gates pass, set this task to `done`, set the plan status to `completed`, and move the
   complete folder to `docs/copilot_plans/completed/dashboard-focal-hierarchy/`.
6. Rebase external relative Markdown links after the move and update incoming links in other plans
   that target the former location.
7. Verify every plan/task link resolves after the move.
