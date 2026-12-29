# 003 - Budget restore logic

**Status:** pending

Plan: [category-budget-recovery](../plan.md)

## Goal

Add a restore operation for archived budgets that blocks with a reason when an active budget has the same name.

## Prerequisites

None. Independent of category work.

## Scope

- In [repository.ts](../../../../../packages/database/src/repository.ts), add a restore function that sets the budget active.
- Reuse the name rule from `assertUniqueBudgetName` (around lines 426–446): trimmed, case-insensitive, active budgets only.
- Verify that `listBudgets(workspaceId, true)` returns archived budgets (currently unverified).

## Test first

1. In the database budget test file, add cases for: restore succeeds; restore blocked by active name conflict; restore does not change other budget fields.
2. Run `pnpm --filter @expense/database test`. Expect the new cases to fail.

## Implementation

- Keep the change in the database package. Money stays in minor units.

## Verification

- `pnpm --filter @expense/database test` passes.
- `pnpm --filter @expense/database lint` passes with no warnings.

## Done when

- AC5 and AC6 (logic part) are covered by passing database tests.
