# 005 - Add FAB to primary tabs

**Status:** pending

Back to [plan](../plan.md).

## Prerequisites

- [002 - Reorder tabs and remove Overview](002-reorder-tabs-and-remove-overview.md): confirms the final tab set.

## Goal

Show a `FloatingActionButton` that navigates to `FastEntry` on Reports, Budgets, and Accounts. Transactions already has one.

## Scope

- Add `FloatingActionButton` to [ReportsScreen.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.tsx), [BudgetsScreen.tsx](../../../../../apps/mobile/src/screens/BudgetsScreen.tsx), and [AccountsScreen.tsx](../../../../../apps/mobile/src/screens/AccountsScreen.tsx), matching the existing usage in [TransactionsScreen.tsx](../../../../../apps/mobile/src/screens/TransactionsScreen.tsx) line 346.
- Accessible label consistent with the existing FAB.
- Bottom spacing added to scroll content so the last item is not covered by the FAB or tab bar.

## Invariants

- FAB navigates to `FastEntry` only; no new actions.

## Verification

- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile test -- ReportsScreen BudgetsScreen AccountsScreen`

## Completion criteria

- FAB appears on Reports, Transactions, Budgets, Accounts (AC3).
- Last list item remains reachable on small screens.
- Task status changed to `done` in this file and in the plan.
