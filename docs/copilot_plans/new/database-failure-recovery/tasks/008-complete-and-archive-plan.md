**Status:** pending

# 008 - Complete and Archive Plan

[Back to plan](../plan.md)

## Dependencies

- [001 - Reproduce database failure](001-reproduce-database-failure.md)
- [002 - Add migration integrity](002-add-migration-integrity.md)
- [003 - Harden repository initialization](003-harden-repository-initialization.md)
- [004 - Centralize recovery errors](004-centralize-recovery-errors.md)
- [005 - Update mobile recovery states](005-update-mobile-recovery-states.md)
- [006 - Add mobile recovery tests](006-add-mobile-recovery-tests.md)
- [007 - Verify database recovery](007-verify-database-recovery.md)

## Goal

Audit this plan and every task, complete required verification, and archive the folder only after
the audit passes.

## Completion gate

1. Verify every task file is `done`.
2. Verify [plan.md](../plan.md) is `completed`.
3. Confirm required database, mobile, accounting, typecheck, lint, and live-web verification passed.
4. If any task is blocked or verification is missing or failed, keep the plan under
   `docs/copilot_plans/new/database-failure-recovery/` and correct the status or blocker.
5. When all gates pass, set this task to `done`, set the plan status to `completed`, and move the
   complete folder to
   `docs/copilot_plans/completed/database-failure-recovery/`.
6. Rebase any external relative Markdown links after the move and update incoming links in other
   new or completed plans that target this former location.
7. Verify every plan/task link resolves after the move.
