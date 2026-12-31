# 005 - Immutable budget edit fields

**Status:** pending

Plan: [category-budget-recovery](../plan.md)

## Goal

Complete immutable-field presentation in existing budget edit mode. The Edit entry point already exists.

## Prerequisites

- No task dependency. This task edits `BudgetEditorScreen.tsx` and can proceed independently of budget restore UI.

## Scope

- Preserve the existing Edit button and `BudgetEditor` route with `budgetId`.
- In [BudgetEditorScreen.tsx](../../../../../apps/mobile/src/screens/BudgetEditorScreen.tsx), replace the interactive period type control in edit mode with read-only period text.
- Add read-only workspace and created-date presentation using existing workspace and `BudgetView.createdAt` data.
- Retain read-only scope/category presentation and explain "fixed to preserve budget history."
- Do not change name, amount, dates, rollover, warning threshold, or refund attribution editing.
- Do not add another Edit button or navigation path.

## Test first

1. In `apps/mobile/src/screens/BudgetsScreen.test.tsx`, confirm the existing Edit button navigates with `budgetId`.
2. In `apps/mobile/src/screens/BudgetEditorScreen.test.tsx`, add cases for: workspace, category, period type, and created date are read-only; period type cannot be changed; editable fields save and return to Budgets.
3. Run `pnpm --filter @expense/mobile test`. The existing scope test should pass; immutable-field tests will fail until the editor presentation is complete.

## Implementation

- Do not add a control that only looks functional. Read-only fields must explain why they are fixed.
- Budget totals and spent/left values come from existing services, not new UI math.

## Verification

- `pnpm --filter @expense/mobile test` passes.
- `pnpm --filter @expense/mobile typecheck` passes.
- `pnpm --filter @expense/mobile lint` passes.

## Done when

- AC7, AC8, and AC9 (edit part) are covered by passing tests.
