**Status:** blocked

## Blocker

Task 008 cannot proceed because [Task 007](007-verify-responsive-visual-system.md) is blocked
on unavailable Android/iOS physical or emulator visual verification.

# 008 - Complete and Archive Plan

[Back to plan](../plan.md)

## Dependencies

- [001 - Define visual roles](001-define-visual-roles.md)
- [002 - Audit affected surfaces](002-audit-affected-surfaces.md)
- [003 - Add shared UI primitives](003-add-shared-ui-primitives.md)
- [004 - Restyle dashboard](004-restyle-dashboard.md)
- [005 - Restyle transaction lists](005-restyle-transaction-lists.md)
- [006 - Restyle reports and supporting screens](006-restyle-reports-and-supporting-screens.md)
- [007 - Verify responsive visual system](007-verify-responsive-visual-system.md)

## Goal

Audit this plan and every task, complete required verification, and archive the folder only after
the audit passes.

## Completion gate

1. Verify every task file is `done`.
2. Verify [plan.md](../plan.md) is `completed`.
3. Confirm shared UI, mobile, accounting, typecheck, lint, and workspace verification passed.
4. If any task is blocked or required verification is missing or failed, keep the plan under
   `docs/copilot_plans/new/premium-visual-system/` and correct the status or blocker.
5. When all gates pass, set this task to `done`, set the plan status to `completed`, then move the
   complete folder to `docs/copilot_plans/completed/premium-visual-system/`.
6. Rebase external relative Markdown links after the move and update incoming links in other plans
   that target the former location.
7. Verify every plan/task link resolves after the move.
