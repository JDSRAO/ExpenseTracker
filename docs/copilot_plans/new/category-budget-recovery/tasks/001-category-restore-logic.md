# 001 - Category restore logic

**Status:** pending

Plan: [category-budget-recovery](../plan.md)

## Goal

Add a restore operation for archived categories in the domain and database layers, with parent and name checks and an atomic account update.

## Prerequisites

None.

## Scope

- Add a restore function in `packages/database/src/repository.ts` that sets the category active and clears `archived_at` on the linked account.
- Block restore with `PARENT_ARCHIVED` (see [categoryHierarchy.ts](../../../../../packages/domain/src/categoryHierarchy.ts)) when the parent is archived.
- Block restore when an active category has the same trimmed, case-insensitive name.
- Expose the operation through `apps/mobile/src/data/sqliteRepository.ts`.
- Confirm whether the operation log needs a schema change. Expected: no migration.

## Test first

1. In the database package test file for categories, add cases for: restore succeeds; restore blocked by archived parent; restore blocked by name conflict; account update is rolled back when a forced failure occurs.
2. Run `pnpm --filter @expense/database test`. Expect the new cases to fail because the restore function does not exist.

## Implementation

- Implement the restore function in a single SQLite transaction.
- Keep posted journals and postings untouched.

## Verification

- `pnpm --filter @expense/database test` passes.
- `pnpm --filter @expense/domain test` passes if domain rules changed.
- `pnpm --filter @expense/database lint` passes with no warnings.

## Docs

- Update the data dictionary only if the operation log schema changes.

## Done when

- All new database cases pass.
- The operation-log schema question is answered in the task notes.
