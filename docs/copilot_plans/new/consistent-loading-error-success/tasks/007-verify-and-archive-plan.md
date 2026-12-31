**Status:** pending

# 007 - Verify and Archive Plan

[Back to plan](../plan.md)

## Dependencies

- [001 - Define state contract](001-define-state-contract.md)
- [002 - Add shared state primitives](002-add-shared-state-primitives.md)
- [003 - Apply foundation to reports and transactions](003-reports-and-transactions-states.md)
- [004 - Apply foundation to budgets and accounts](004-budgets-and-accounts-states.md)
- [005 - Apply foundation to entry and goals](005-entry-and-goals-states.md)
- [006 - Apply foundation to workspace and form loading](006-workspace-and-form-states.md)

## Goal

Complete automated and manual verification, then archive the plan only after every required gate
passes.

## Verification

- `pnpm --filter @expense/ui test`
- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test:accounting` only if implementation touched ledger, database, transfer, refund, card,
  import, budget, or migration behavior
- Verify representative screens in light and dark themes.
- Verify text scaling and screen-reader reading order.
- Verify retry, restore, no-match, empty, unavailable, and partial-success states.
- Verify interrupted and duplicate submission behavior.

## Completion gate

1. Verify every task file is `done`.
2. Verify [plan.md](../plan.md) is `completed`.
3. Confirm all required verification has passed.
4. If any task is blocked or verification failed, keep the plan under
   `docs/copilot_plans/new/consistent-loading-error-success/`, correct the status or blocker, and do
   not archive it.
5. When all gates pass, set this task to `done`, set the plan status to `completed`, then move the
   complete folder to `docs/copilot_plans/completed/consistent-loading-error-success/`.
6. Rebase external relative Markdown links after the move and update incoming links in other plans
   that target the former location.
7. Verify every plan/task link resolves after the move.
