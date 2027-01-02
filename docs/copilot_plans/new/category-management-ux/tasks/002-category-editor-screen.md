# 002 - Dedicated category editor screen

**Status:** pending

Plan: [category-management-ux](../plan.md)

## Prerequisites

- [001 - Category data, search, and color contract](001-category-data-search-and-color-contract.md)

## Goal

Provide one dedicated stack screen for creating and editing categories, with
recovery states, validation, parent rules, and discard protection.

## Scope

- Add `apps/mobile/src/screens/CategoryEditorScreen.tsx`.
- Add route `CategoryEditor: { categoryId?: string }` in
  `apps/mobile/src/navigation/types.ts` and register it in
  `apps/mobile/src/App.tsx`.
- Support create mode (no `categoryId`) and edit mode (`categoryId`).
- Load category list and parent choices from the repository.
- Fields: Category name, Category type (create only), Category placement,
  Parent category when subcategory, Category icon, Category activity.
- No Category color field.
- Preserve existing stored color via the Task 001 update contract.
- Reuse existing validation, `eligibleParentOptions`, parent-blocker
  explanation, and reparent confirmation.
- Use `usePreventRemove` for discard protection on dirty drafts.
- On success, show shared toast (`Category created` / `Category updated`) and
  return to the list.
- No inline form remains in `CategoriesScreen.tsx` after Task 004.

## Behavior and states

- Create defaults match existing `emptyDraft()` minus color.
- Edit mode loads the current category from `repository.categories(workspaceId)`
  and handles loading, load failure with retry, and missing/archived category
  states.
- Parent choices exclude archived categories, same-id edit target, wrong type,
  and parents with live children; currently selected valid parent stays visible.
- When editing a category with live children, hide placement/parent controls and
  show the existing explanation; reparenting keeps the named confirmation
  dialog.
- Type cannot change after creation.
- Busy guard prevents duplicate saves; save failures show inline form error and
  retain the draft.
- Dirty back navigation asks `Discard unsaved changes?`; clean back exits
  immediately.
- Accessibility: labeled fields, accessible headers, alert semantics for
  errors, 44x44 controls.

## Test first

1. Add `apps/mobile/src/screens/CategoryEditorScreen.test.tsx` covering:
   - create mode default draft, no color field, validation failure retaining
     input, successful create sending icon and no color, toast and back;
   - edit mode loading, type read-only, no color field, stored color preserved
     through repository contract, successful update toast and back;
   - parent choices only eligible options, required parent validation,
     live-children placement lock, reparent confirmation;
   - loading, load error/retry, missing and archived category states;
   - dirty discard guard on header/native back and clean back without prompt;
   - busy save guard and save failure inline error.
2. Update `apps/mobile/src/App.navigation.test.tsx` for the `CategoryEditor`
   route with and without `categoryId` and its dynamic title.
3. Run `pnpm --filter @expense/mobile test -- src/screens/CategoryEditorScreen.test.tsx src/App.navigation.test.tsx`.
   Expect failures because the screen and route do not exist.

## Implementation

- Model loading and navigation behavior on `AccountEditorScreen.tsx` and
  `BudgetEditorScreen.tsx`.
- Use `useRepositoryData` for category loading and preserve entered draft across
  background refresh.
- Use `router`/stack navigation to return with `navigation.goBack()`.
- Use `useToast` for success messages.
- Keep existing text/labels for field validation and parent rules where
  possible.

## Verification

- `pnpm --filter @expense/mobile test -- src/screens/CategoryEditorScreen.test.tsx src/App.navigation.test.tsx`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`

## Docs

- No schema or accounting docs change.

## Done when

- New route exists and works for create and edit.
- All listed editor states and guards are covered by tests.
- No Category color control or payload is emitted by the editor.
- Icon and activity remain editable.
