# 002 - Category restore UI

**Status:** pending

Plan: [category-budget-recovery](../plan.md)

## Goal

Show a Restore action on archived categories in the Categories screen, and show a blocked reason when restore fails.

## Prerequisites

- [001 - Category restore logic](001-category-restore-logic.md): the UI calls the restore operation.

## Scope

- [CategoriesScreen.tsx](../../../../../apps/mobile/src/screens/CategoriesScreen.tsx): replace the caption-only archived branch (around lines 481–487) with an archived section that has a Restore action per card.
- Confirmation before restore. On success the card moves to active. On a blocked restore, show the reason and keep the card archived.

## Test first

1. In the mobile categories screen test file, add cases for: Restore action visible on archived cards; confirmation required; blocked reason shown on conflict; accessible label names the category.
2. Run `pnpm --filter @expense/mobile test`. Expect the new cases to fail.

## Implementation

- Render the blocked reason as text, not colour alone.
- Do not calculate any money values in the UI.

## Verification

- `pnpm --filter @expense/mobile test` passes.
- `pnpm --filter @expense/mobile typecheck` passes.
- `pnpm --filter @expense/mobile lint` passes.

## Done when

- AC1, AC2, AC3 (UI part), and AC9 (category part) are covered by passing tests.
