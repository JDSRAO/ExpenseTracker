# 004 - Formats settings UI

**Status:** pending

Plan: [workspace-display-formats](../plan.md)

## Prerequisites

- [002 - Replace locale with display formats in the data layer](002-replace-locale-with-display-formats.md)
- [003 - Build the presets and the shared formatter](003-presets-and-shared-formatter.md)

## Goal

Users change the workspace display formats from settings, with a live preview.

## Scope

- Formats section in `apps/mobile/src/screens/WorkspaceSettingsScreen.tsx`:
  - date format radio group
  - number preset radio group
  - first day of week radio group
  - preview line with a sample date and amount
- Save through the mobile repository. The operation is logged like other workspace updates.
- Weekly budget note (when first day is Sunday): state that weekly budgets run Monday to Sunday and show the actual range. Applies because task 001 chose option (a).

## Files to inspect

- `apps/mobile/src/screens/WorkspaceSettingsScreen.tsx`
- Budget screen and its weekly range display (`apps/mobile/src/screens/BudgetEditorScreen.tsx`, around lines 114–131)

## Test first

Add failing tests:

1. Formats section shows the three groups with the current values selected.
2. The preview updates when a preset changes.
3. A failed save shows an error and keeps the previous format.
4. The weekly budget note appears when first day is Sunday.

Run and confirm failure:

```powershell
pnpm --filter @expense/mobile test
```

## Steps

1. Write the failing tests.
2. Build the section with text labels and the preview.
3. Wire save through the repository.
4. Re-run tests, then `pnpm --filter @expense/mobile typecheck` and `pnpm --filter @expense/mobile lint`.

## Completion criteria

- [ ] Tests written first and then pass.
- [ ] Controls have text labels and accessible names.
- [ ] Preview is announced to screen readers.

## Verification

- `pnpm --filter @expense/mobile test` passes.
- `pnpm --filter @expense/mobile lint` passes.
