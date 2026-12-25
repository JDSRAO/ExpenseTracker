# 004 - Relocate available-to-spend hero to Budgets

**Status:** pending

Back to [plan](../plan.md).

## Prerequisites

- [002 - Reorder tabs and remove Overview](002-reorder-tabs-and-remove-overview.md): Overview is removed, so the hero needs a new home.

## Goal

Move the "Available to spend" hero from [DashboardScreen.tsx](../../../../../apps/mobile/src/screens/DashboardScreen.tsx) to [BudgetsScreen.tsx](../../../../../apps/mobile/src/screens/BudgetsScreen.tsx). The recent-transactions list is dropped (user decision), so it is not moved.

## Scope

- Read the repository value (`DashboardView.remainingBudgetLabel`, [types.ts](../../../../../apps/mobile/src/data/types.ts)) through the existing data path. Do not compute it in the UI.
- Render it in a `HeroSurface` at the top of Budgets with a clear label and currency context.
- Add loading, empty, and error states using the existing Overview recovery copy, adjusted for Budgets.
- Do not change repository logic in [sqliteRepository.ts](../../../../../apps/mobile/src/data/sqliteRepository.ts).

## Invariants

- No money arithmetic in React Native components. The value comes from the repository label.
- Currency is shown with the amount.

## Verification

- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile test -- BudgetsScreen`

## Completion criteria

- Budgets shows the same repository value as Overview did for the same period (AC5).
- Loading, empty, and error states render with accessible copy.
- Task status changed to `done` in this file and in the plan.
