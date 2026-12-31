# 002 - Category restore UI verification

**Status:** pending

Plan: [category-budget-recovery](../plan.md)

## Goal

Verify the existing confirmed Restore action on archived categories and add focused blocked-state tests for archived-parent and name-conflict failures.

## Prerequisites

- [001 - Category restore validation](001-category-restore-logic.md): conflict and parent reasons must be available from the repository.

## Scope

- Preserve the existing Restore action and confirmation in [CategoriesScreen.tsx](../../../../../apps/mobile/src/screens/CategoriesScreen.tsx).
- Add tests for archived-parent and active-name-conflict persistence errors.
- Confirm blocked reasons are announced with `accessibilityRole="alert"` and keep the card archived.
- No category UI redesign or new restore operation.

## Test first

1. In `apps/mobile/src/screens/CategoriesScreen.test.tsx`, add cases for: restore confirmation; blocked archived-parent reason; blocked name-conflict reason; accessible label names the category.
2. Run `pnpm --filter @expense/mobile test`. The existing restore test should pass; conflict tests may fail until task 001 completes.

## Implementation

- Render the blocked reason as text, not colour alone.
- Do not calculate any money values in the UI.

## Verification

- `pnpm --filter @expense/mobile test` passes.
- `pnpm --filter @expense/mobile typecheck` passes.
- `pnpm --filter @expense/mobile lint` passes.

## Done when

- AC1, AC2, AC3 (UI part), and AC9 (category part) are covered by passing tests.
