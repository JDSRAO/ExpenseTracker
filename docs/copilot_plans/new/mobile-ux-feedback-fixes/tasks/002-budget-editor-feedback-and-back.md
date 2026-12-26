# 002 - Budget Editor Feedback and Back Arrow

**Status:** pending

Back to [plan](../plan.md). Prerequisites: [001 - Enforce budget name uniqueness](001-enforce-budget-name-uniqueness.md),
which defines the `ConflictError` contract used for the inline error.

## Goal

Show an inline error for a duplicate name, prevent repeated saves, show success feedback, and
restore the native back arrow.

## Scope

- [BudgetEditorScreen.tsx](../../../../../apps/mobile/src/screens/BudgetEditorScreen.tsx): header
  override (around lines 150–180), `saveBudget` (around lines 290–300), name validation (line 256).
- Toast or snackbar primitive in `packages/ui`, only if none exists.

## Implementation

- Map `ConflictError` from save to the name field's error text. Save stays enabled so the user can
  rename.
- Set a synchronous in-flight ref at the start of save so a second tap in the same frame is ignored.
- On success, show a toast, then go back.
- Add a minimal toast component in `packages/ui` (no toast exists yet). It shows a short message
  for 4 seconds and then dismisses automatically. Export it from `packages/ui/src/index.ts`.
- Host the toast once in `App.tsx`, above the navigation stack, and expose `showToast` through a
  small context. Do not render it inside the editor, because it would unmount on back. The list
  screen then shows the toast after the editor goes back.
- If a save fails, reset the in-flight ref so the user can retry.
- Remove `headerBackVisible: false` and the custom Cancel `headerLeft`. Keep the in-form Cancel
  button. Keep `usePreventRemove` so native back still triggers the discard guard.

## Tests

- `pnpm --filter @expense/mobile test`: duplicate error shown; double tap saves once; success
  feedback shown; discard guard runs on native back when the form is dirty.

## Completion criteria

- [ ] Inline duplicate error, double-submit guard, success feedback, native back arrow.
- [ ] Cancel button and discard guard still work.
- [ ] `pnpm --filter @expense/mobile test` and `pnpm --filter @expense/mobile typecheck` pass.
