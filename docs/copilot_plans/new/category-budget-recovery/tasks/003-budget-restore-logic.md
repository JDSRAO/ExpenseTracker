# 003 - Budget restore logic

**Status:** pending

Plan: [category-budget-recovery](../plan.md)

## Goal

Add a restore operation for archived budgets and expose archived-budget listing through the existing repository contract.

## Prerequisites

None. Independent of category work.

## Scope

- In [repository.ts](../../../../../packages/database/src/repository.ts), add `unarchiveBudget(id, unarchivedAt)` that clears `archived_at`, sets `active: true`, updates sync metadata, logs the operation, and returns/commits consistently with existing repository patterns.
- Reuse `assertUniqueBudgetName`: trimmed, case-insensitive, active budgets only.
- Add `unarchiveBudget` to `ExpenseRepository` and the mobile `FinanceRepository`.
- Add optional `includeArchived` support to the mobile budget read method and include an `archived` field in `BudgetView`.
- Preserve workspace, category, period type, created timestamp, amount, rollover, warning threshold, and refund policy.

## Test first

1. In `packages/database/src/__tests__/repository.test.ts`, add cases for: restore succeeds; restore blocked by active name conflict; restore leaves immutable and mutable fields unchanged except archival/activity metadata.
2. Run `pnpm --filter @expense/database test`. Expect the new cases to fail because `unarchiveBudget` does not exist.

## Implementation

- Implement `unarchiveBudget` in the database package and the matching mobile adapter.
- Keep money in integer minor units.
- Run restore logic and name validation inside the existing SQLite transaction pattern.

## Verification

- `pnpm --filter @expense/database test` passes.
- `pnpm --filter @expense/database lint` passes with no warnings.

## Done when

- AC5 and AC6 (logic part) are covered by passing database tests.
