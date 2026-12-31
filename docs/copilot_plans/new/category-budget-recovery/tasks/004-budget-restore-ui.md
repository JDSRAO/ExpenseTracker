# 004 - Budget restore UI

**Status:** pending

Plan: [category-budget-recovery](../plan.md)

## Goal

Show archived budgets on the Budgets screen with a confirmed Restore action and blocked/failed states.

## Prerequisites

- [003 - Budget restore logic](003-budget-restore-logic.md): the UI calls the restore operation and receives archived budget views.

## Scope

- [BudgetsScreen.tsx](../../../../../apps/mobile/src/screens/BudgetsScreen.tsx): keep active-budget cards in the main list and add an Archived budgets section below them.
- Load archived budgets explicitly by calling `repository.budgets(workspaceId, true)` or an equivalent typed filtered read model.
- Add one confirmed Restore action per archived budget.
- Blocked restore shows the repository reason and keeps the budget archived.
- Loading, empty, repository error, success, and retry behavior must remain usable.

## Test first

1. In `apps/mobile/src/screens/BudgetsScreen.test.tsx`, add cases for: archived section lists archived budgets; Restore requires confirmation; blocked reason shown on conflict; accessible label names the budget.
2. Run `pnpm --filter @expense/mobile test`. Expect the new cases to fail until Task 003 and the read model exist.

## Implementation

- Place the Archived budgets section below active cards and above screen footer content.
- Keep the available-to-spend hero and active ledger calculations unchanged.

## Verification

- `pnpm --filter @expense/mobile test` passes.
- `pnpm --filter @expense/mobile typecheck` passes.
- `pnpm --filter @expense/mobile lint` passes.

## Done when

- AC5, AC6 (UI part), and AC9 (budget restore part) are covered by passing tests.
