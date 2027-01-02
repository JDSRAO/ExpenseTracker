# 001 - Category data, search, and color contract

**Status:** pending

Plan: [category-management-ux](../plan.md)

## Goal

Add deterministic category search behavior and update mobile category data
contracts so category create/edit no longer requires color while existing
stored color values are preserved.

## Prerequisites

None.

## Scope

- Add a pure search helper in `apps/mobile/src/data/categories.ts` that works
  with the full category set and type filter.
- Remove color from category drafts, validation, and saved create/update
  payloads; remove `CATEGORY_COLOR_OPTIONS`.
- Keep `Category icon` in drafts and validation.
- Make `UpdateCategoryInput.color` optional in `apps/mobile/src/data/types.ts`.
- Preserve existing stored `color` in `apps/mobile/src/data/sqliteRepository.ts`
  `updateCategory` when input omits color.
- Keep the existing `CategoryView` optional `color` and `icon` read fields for
  compatibility.
- No schema, database package, ledger, reporting, or migration changes.

## Contract

- Search normalization: trim, lowercase, split on whitespace; blank query
  returns no search filtering.
- Every search term must appear in the category name or full category path
  (`categoryPath`).
- Search uses the full categorized workspace list for role, count, and blocker
  calculations.
- Non-empty search returns matching rows flat (no indentation) with archived
  rows last; empty search preserves `buildCategoryRows` hierarchy.
- Create without color produces no `color` property; update without color keeps
  any existing stored `color` unchanged.
- Icon remains validated and passed through.

## Test first

1. Update `apps/mobile/src/data/categories.test.ts` with cases for:
   - name, parent-name, and path matching;
   - case-insensitive trimmed multi-term queries;
   - blank/whitespace query preserving hierarchy;
   - flat search results and archived ordering;
   - full-category role/count/blocker behavior while searching/filtering;
   - validation omitting color and retaining icon.
2. Update `apps/mobile/src/data/sqliteRepository.test.ts` with cases proving:
   - `createCategory` without color succeeds;
   - updating a category that already has a stored color without sending color
     preserves the stored value;
   - category icon continues to persist.
3. Run `pnpm --filter @expense/mobile test -- src/data/categories.test.ts src/data/sqliteRepository.test.ts`.
   Expect failures for the missing search behavior and the color-preservation
   contract before implementation.

## Implementation

- Implement the search helper using the full category list and existing
  `categoryPath` / `buildCategoryRows` semantics.
- Remove color from `CategoryDraft`, `ValidCategoryDetails`, `emptyDraft`
  consumers, `validateCategoryDetails`, and `CATEGORY_COLOR_OPTIONS`.
- Keep icon in all category draft/validation/update paths.
- Update `UpdateCategoryInput` and `sqliteRepository.updateCategory` to omit
  writing color when no color is supplied, preserving `current.color`.
- Keep create payloads color-free from the mobile editor path.

## Verification

- `pnpm --filter @expense/mobile test -- src/data/categories.test.ts src/data/sqliteRepository.test.ts`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`

## Docs

- No schema, migration, data dictionary, or ADR change is expected; color
  remains a supported optional stored field.

## Done when

- Search helper is covered by deterministic unit tests and honors all matching,
  ordering, and hierarchy rules.
- Validation and drafts no longer require color and still bracket icon.
- Existing stored color survives an update without color input, verified by a
  repository test.
- No schema or ledger packages changed.
