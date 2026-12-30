# 007 - Complete and archive plan

**Status:** pending

**Plan:** [Savings Goal Funding](../plan.md)

**Prerequisites:**

- [001 - Define funding contracts](001-funding-contracts.md)
- [002 - Add funding schema and persistence](002-funding-schema-and-persistence.md)
- [003 - Implement compound funding command](003-compound-funding-command.md)
- [004 - Build goal funding UI and history](004-goal-funding-ui.md)
- [005 - Update backup, reports, and documentation](005-funding-backup-docs.md)
- [006 - Complete verification](006-funding-verification.md)

## Goal

Audit the plan and every task, confirm all required verification has passed, and archive the complete
folder.

## Scope

1. Confirm every predecessor is `done`.
2. Confirm this plan is `completed` only after the audit passes.
3. Confirm every task status is valid for the current lifecycle.
4. Confirm required accounting, database, ledger, domain, mobile, typecheck, and lint verification
   is complete and passing.
5. Rebase relative links in external files whose resolution changes when this folder moves.
6. Move the entire `docs/copilot_plans/new/savings-goal-funding/` folder to
   `docs/copilot_plans/completed/savings-goal-funding/`.
7. Update incoming relative links in other plans that refer to the former location.
8. Verify every plan/task link resolves after the move.

Do not mark this task done, mark the plan completed, or move the folder if any predecessor is not
done or required verification has failed.

If the audit fails, keep the folder under `docs/copilot_plans/new/savings-goal-funding/`, correct
the statuses or remaining work, and repeat the audit.

## Completion criteria

- [plan.md](../plan.md) has `**Status:** completed`.
- Every task file, including this one, has `**Status:** done`.
- Required verification from task 006 passes.
- The folder exists only under `docs/copilot_plans/completed/savings-goal-funding/`.
- Plan and task links resolve after the move.
