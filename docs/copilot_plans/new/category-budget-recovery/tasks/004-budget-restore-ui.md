# 004 - Budget restore UI

**Status:** pending

Plan: [category-budget-recovery](../plan.md)

## Goal

Show archived budgets on the Budgets screen with a Restore action, and show the name-conflict reason when restore is blocked.

## Prerequisites

- [003 - Budget restore logic](003-budget-restore-logic.md): the UI calls the restore operation.

## Scope

- [BudgetsScreen.tsx](../../../../../apps/mobile/src/screens/BudgetsScreen.tsx): add an Archived budgets section (placement to be confirmed in this task) with a Restore action per budget.
- Confirmation before restore. Blocked restore shows the reason.

## Test first

1. In the mobile budgets screen test file, add cases for: archived section lists archived budgets; Restore requires confirmation; blocked reason shown on conflict; accessible label names the budget.
2. Run `pnpm --filter @expense/mobile test`. Expect the new cases to fail.

## Implementation

- Confirm the section placement on the current layout and record the decision in the task notes.

## Verification

- `pnpm --filter @expense/mobile test` passes.
- `pnpm --filter @expense/mobile typecheck` passes.
- `pnpm --filter @expense/mobile lint` passes.

## Done when

- AC5, AC6 (UI part), and AC9 (budget restore part) are covered by passing tests.
