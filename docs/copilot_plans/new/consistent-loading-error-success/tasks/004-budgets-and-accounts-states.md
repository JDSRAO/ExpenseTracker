**Status:** pending

# 004 - Apply Foundation to Budgets and Accounts

[Back to plan](../plan.md)

## Prerequisites

- [002 - Add shared state primitives](002-add-shared-state-primitives.md)

## Goal

Make budget and account loading, empty, unavailable, and ready states consistent.

## Files and packages to inspect

- [BudgetsScreen.tsx](../../../../../apps/mobile/src/screens/BudgetsScreen.tsx)
- [BudgetsScreen.test.tsx](../../../../../apps/mobile/src/screens/BudgetsScreen.test.tsx)
- [AccountsScreen.tsx](../../../../../apps/mobile/src/screens/AccountsScreen.tsx)
- [AccountsScreen.test.tsx](../../../../../apps/mobile/src/screens/AccountsScreen.test.tsx)
- [AccountSummary.tsx](../../../../../apps/mobile/src/screens/AccountSummary.tsx)

## Outcomes

- Preserve existing ledger-derived available-to-spend behavior.
- Distinguish no budgets/accounts from unavailable data.
- Keep account and budget recovery actions specific and calm.
- Preserve exact account, available-credit, and budget labels.

## Test-first

Update budget and account tests to cover loading, empty, unavailable, retry, and ready states.

Before implementation, run:

- `pnpm --filter @expense/mobile test -- src/screens/BudgetsScreen.test.tsx src/screens/AccountsScreen.test.tsx`

## Verification

- `pnpm --filter @expense/mobile test -- src/screens/BudgetsScreen.test.tsx src/screens/AccountsScreen.test.tsx`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`

## Completion criteria

- Empty and unavailable states remain distinct.
- Existing budget and account recovery behavior remains intact.
- No UI component calculates or copies balances.
