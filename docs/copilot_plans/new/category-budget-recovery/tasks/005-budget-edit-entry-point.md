# 005 - Budget edit entry point

**Status:** pending

Plan: [category-budget-recovery](../plan.md)

## Goal

Add an Edit button to each budget card that opens `BudgetEditorScreen` in edit mode, with workspace, category, period type, and created date locked.

## Prerequisites

- [004 - Budget restore UI](004-budget-restore-ui.md): both tasks edit `BudgetsScreen.tsx`, so this runs after it to avoid conflicts.

## Scope

- [BudgetsScreen.tsx](../../../../../apps/mobile/src/screens/BudgetsScreen.tsx): add an Edit button to each card (around lines 120–152) that navigates to `BudgetEditor` with `budgetId`.
- [BudgetEditorScreen.tsx](../../../../../apps/mobile/src/screens/BudgetEditorScreen.tsx): show locked fields as read-only with a disabled reason. Edit mode already exists through `budgetId` (around lines 145–188).
- Route params are already defined in [types.ts](../../../../../apps/mobile/src/navigation/types.ts) (line 18).

## Test first

1. In the mobile budget editor test file, add cases for: Edit button opens edit mode with `budgetId`; locked fields are read-only with a reason; editable fields save and return to Budgets.
2. Run `pnpm --filter @expense/mobile test`. Expect the new cases to fail.

## Implementation

- Do not add a control that only looks functional. Locked fields must explain why they are locked.
- Budget totals and spent/left values come from existing services, not new UI math.

## Verification

- `pnpm --filter @expense/mobile test` passes.
- `pnpm --filter @expense/mobile typecheck` passes.
- `pnpm --filter @expense/mobile lint` passes.

## Done when

- AC7, AC8, and AC9 (edit part) are covered by passing tests.
