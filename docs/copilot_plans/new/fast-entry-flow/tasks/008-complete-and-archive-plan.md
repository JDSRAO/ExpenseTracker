**Status:** pending

# 008 - Complete and Archive Plan

[Back to plan](../plan.md)

## Dependencies

- [001 - Define staged entry state](001-define-staged-entry-state.md)
- [002 - Add capture stage](002-add-capture-stage.md)
- [003 - Organize details stage](003-organize-details-stage.md)
- [004 - Add review and confirmation](004-add-review-and-confirmation.md)
- [005 - Preserve advanced entry variants](005-preserve-advanced-entry-variants.md)
- [006 - Add staged entry tests](006-add-staged-entry-tests.md)
- [007 - Verify entry flow](007-verify-entry-flow.md)

## Goal

Audit this plan and every task, complete required verification, and archive the folder only after
the audit passes.

## Completion gate

1. Verify every task file is `done`.
2. Verify [plan.md](../plan.md) is `completed`.
3. Confirm mobile, accounting, typecheck, lint, and workspace verification passed.
4. If any task is blocked or verification is missing or failed, keep the plan under
   `docs/copilot_plans/new/fast-entry-flow/` and correct the status or blocker.
5. When all gates pass, set this task to `done`, set the plan status to `completed`, and move the
   complete folder to `docs/copilot_plans/completed/fast-entry-flow/`.
6. Rebase external relative Markdown links after the move and update incoming links in other plans
   that target the former location.
7. Verify every plan/task link resolves after the move.
