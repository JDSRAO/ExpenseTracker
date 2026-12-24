**Status:** pending

# 006 - Complete and Archive Plan

[Back to plan](../plan.md)

## Dependencies

- [001 - Establish safe-area shell](001-establish-safe-area-shell.md)
- [002 - Categorize Settings and add About](002-categorize-settings-and-add-about.md)
- [003 - Add account editor route](003-add-account-editor-route.md)
- [004 - Add budget editor route](004-add-budget-editor-route.md)
- [005 - Verify mobile layout and accessibility](005-verify-mobile-layout-and-accessibility.md)

## Goal

Audit this plan and every task, confirm all required verification, and archive the plan only after
the completion gate passes.

## Completion gate

1. Verify every task file is `done`.
2. Verify [plan.md](../plan.md) is `completed`.
3. Confirm mobile tests, mobile build, workspace tests, typecheck, lint, accounting invariants, and
   recorded layout/accessibility verification passed or are documented repository-specific blockers.
4. If any task is blocked or required verification is missing or failed, keep the plan under
   `docs/copilot_plans/new/settings-editors-safe-area/` and correct the status or blocker.
5. When all gates pass, set this task to `done`, set the plan status to `completed`, and move the
   complete folder to `docs/copilot_plans/completed/settings-editors-safe-area/`.
6. Rebase external relative Markdown links after the move and preserve their repository targets.
7. Update incoming relative links in other plans that refer to this former location.
8. Verify every plan/task link resolves after the move.
