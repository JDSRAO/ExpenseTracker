**Status:** pending

# 007 - Complete and Archive Plan

[Back to plan](../plan.md)

## Dependencies

- [001 - Define report hierarchy](001-define-report-hierarchy.md)
- [002 - Recompose report hub](002-recompose-report-hub.md)
- [003 - Simplify filter sheet](003-simplify-filter-sheet.md)
- [004 - Simplify report output and export](004-simplify-report-output-and-export.md)
- [005 - Add report hub tests](005-add-report-hub-tests.md)
- [006 - Verify reports flow](006-verify-reports-flow.md)

## Goal

Audit this plan and every task, complete required verification, and archive the folder only after
the audit passes.

## Completion gate

1. Verify every task file is `done`.
2. Verify [plan.md](../plan.md) is `completed`.
3. Confirm mobile, reporting, accounting, typecheck, lint, and workspace verification passed.
4. If any task is blocked or required verification is missing or failed, keep the plan under
   `docs/copilot_plans/new/report-control-hub/` and correct the status or blocker.
5. When all gates pass, set this task to `done`, set the plan status to `completed`, and move the
   complete folder to `docs/copilot_plans/completed/report-control-hub/`.
6. Rebase external relative Markdown links after the move and update incoming links in other plans
   that target the former location.
7. Verify every plan/task link resolves after the move.
