**Status:** pending

# 006 - Complete and Archive Plan

[Back to plan](../plan.md)

## Dependencies

- [001 - Audit navigation routes](001-audit-navigation-routes.md)
- [002 - Recompose primary tabs](002-recompose-primary-tabs.md)
- [003 - Add Settings entry point](003-add-settings-entry-point.md)
- [004 - Add navigation tests](004-add-navigation-tests.md)
- [005 - Verify navigation layout](005-verify-navigation-layout.md)

## Goal

Audit this plan and every task, complete required verification, and archive the folder only after
the audit passes.

## Completion gate

1. Verify every task file is `done`.
2. Verify [plan.md](../plan.md) is `completed`.
3. Confirm mobile, typecheck, lint, workspace, and navigation verification passed.
4. If any task is blocked or required verification is missing or failed, keep the plan under
   `docs/copilot_plans/new/bottom-navigation-density/` and correct the status or blocker.
5. When all gates pass, set this task to `done`, set the plan status to `completed`, and move the
   complete folder to `docs/copilot_plans/completed/bottom-navigation-density/`.
6. Rebase external relative Markdown links after the move and update incoming links in other plans
   that target the former location.
7. Verify every plan/task link resolves after the move.
