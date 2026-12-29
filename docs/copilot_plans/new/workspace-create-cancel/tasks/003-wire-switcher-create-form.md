# 003 - Wire switcher sheet to shared form

**Status:** pending

Plan: [../plan.md](../plan.md)

## Goal
Replace the inline create form in the global switcher sheet with `CreateWorkspaceForm`, add the currency picker, and return focus to the "Create workspace" tile after close.

## Prerequisites
- [001 - Extract shared create-workspace form](001-extract-shared-create-workspace-form.md): the form component must exist.
- [002 - Wire header picker to shared form](002-wire-header-picker-create-form.md): both containers share the form contract; 002 settles it first to avoid conflicting edits.

## Scope and files to inspect
- [apps/mobile/src/components/WorkspaceSwitcherSheet.tsx](../../../../../apps/mobile/src/components/WorkspaceSwitcherSheet.tsx): `addWorkspace` (about lines 66–84), the "New workspace" tile and form (about lines 170–200), `saving`, `focusNode`, and `panelHeadingRef`.
- [apps/mobile/src/App.tsx](../../../../../apps/mobile/src/App.tsx): mount point (about line 178); confirm no prop change is needed.
- [apps/mobile/src/App.navigation.test.tsx](../../../../../apps/mobile/src/App.navigation.test.tsx): mocks `WorkspaceSwitcherSheet` (about line 247); confirm the mock still matches.
- Create: `apps/mobile/src/components/WorkspaceSwitcherSheet.test.tsx` if it does not already exist; otherwise add to it. Check for an existing file first.

## Test first
1. Add failing cases for the switcher:
   - The create form shows Cancel and a currency picker (AC-01, AC-06).
   - Cancel with a dirty draft shows the discard alert; Discard closes the sheet and clears the draft (AC-02, AC-04).
   - After Cancel or Discard, focus moves to the "Create workspace" tile (AC-07).
   - A failed create shows the error and keeps the name (AC-08).
   - Android back and backdrop call the form's `requestDismiss()`, so a dirty draft shows the discard alert and nothing happens while saving (AC-02, AC-11).
   - The switcher's currency picker shows the same "Reporting currency" label and number-format hint as the header (AC-10).
2. Run and confirm the new cases fail for the stated reason:
   `pnpm --filter @expense/mobile test -- WorkspaceSwitcherSheet`

## Implementation
- Render `CreateWorkspaceForm` in place of the inline fields. The form now provides the currency picker here too, default `INR`.
- Pass `onCreate` that calls `createWorkspace(name, currency)`, so the switcher's new workspace uses the chosen currency. Previously it passed only the name.
- Pass `onDone` that closes the sheet, clears `error`, and returns focus to the "Create workspace" tile through the existing `focusNode` mechanism.
- Keep the existing `saving` and `busy` behaviour, now provided by the shared form.
- Replace `onRequestClose={onClose}` (about line 93) and the backdrop close with a handler that calls the form's `requestDismiss()` through a ref, so every dismissal path uses the dirty-draft rules (AC-11).
- Check the layout at a narrow width: the currency picker must not clip the Save and Cancel buttons.

## Completion criteria
- `pnpm --filter @expense/mobile test -- WorkspaceSwitcherSheet` passes.
- `pnpm --filter @expense/mobile test -- App.navigation` still passes.
- `pnpm --filter @expense/mobile typecheck` passes.
- The switcher and header render the same fields and use the same dismissal rules.

Set this task to `done` only after the above passes.
