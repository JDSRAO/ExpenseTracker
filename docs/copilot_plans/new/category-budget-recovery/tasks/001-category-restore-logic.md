# 001 - Category restore validation

**Status:** pending

Plan: [category-budget-recovery](../plan.md)

## Goal

Complete category restore validation for active-category name conflicts. Category restore, archived-parent validation, linked-account archival, and mobile exposure already exist.

## Prerequisites

None. Existing restore behavior is already present.

## Scope

- Add an active-category name check to category restore in `packages/database/src/repository.ts`.
- Keep restore blocked with `PARENT_ARCHIVED` when the parent is archived.
- Match names using trimmed, case-insensitive comparison within the category's workspace.
- Exclude the category being restored and all archived categories from the conflict check.
- Keep the existing category and linked-account update in the same SQLite transaction.
- No schema or operation-log migration.

## Test first

1. In `packages/database/src/__tests__/repository.test.ts`, add/confirm cases for: restore succeeds; restore blocked by archived parent; restore blocked by an active trimmed/case-insensitive name conflict; restoring a category with no conflict preserves the linked account state.
2. Run `pnpm --filter @expense/database test`. Expect the name-conflict and linked-category tests to fail only if the conflict guard is absent.

## Implementation

- Implement a private active-category name guard and call it before category restore writes.
- Keep the existing `unarchiveCategory` implementation and single-transaction `updateCategory` write.
- Keep posted journals and postings untouched.

## Verification

- `pnpm --filter @expense/database test` passes.
- `pnpm --filter @expense/domain test` passes; no domain rule change is expected.
- `pnpm --filter @expense/database lint` passes with no warnings.

## Docs

- Update the data dictionary only if the operation log schema changes.

## Done when

- Archived-parent restore remains blocked.
- Active category names are compared without case or surrounding whitespace.
- Name conflict is workspace-scoped and excludes the restored category and archived categories.
- Existing category and linked-account updates remain atomic and pass database tests.
