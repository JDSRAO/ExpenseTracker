# 001 - Extract shared create-workspace form

**Status:** pending

Plan: [../plan.md](../plan.md)

## Goal
Create one `CreateWorkspaceForm` component that both create surfaces will render, so the fields, Save/Cancel, dirty-draft guard, and save-state rules live in one place.

## Prerequisites
None. This is the first task. No prerequisite task files.

## Scope and files to inspect
- [apps/mobile/src/components/WorkspaceHeader.tsx](../../../../../apps/mobile/src/components/WorkspaceHeader.tsx): current form markup and `addWorkspace` logic to move.
- [apps/mobile/src/components/WorkspaceSwitcherSheet.tsx](../../../../../apps/mobile/src/components/WorkspaceSwitcherSheet.tsx): current form markup, `saving`, and `busy` handling.
- [apps/mobile/src/screens/AccountEditorScreen.tsx](../../../../../apps/mobile/src/screens/AccountEditorScreen.tsx): reference for the discard alert wording and clean-draft Cancel.
- Create: `apps/mobile/src/components/CreateWorkspaceForm.tsx`.
- Create: `apps/mobile/src/components/CreateWorkspaceForm.test.tsx`.

Do not change the containers in this task; tasks 002 and 003 wire them.

## Test first
1. Add `CreateWorkspaceForm.test.tsx` with failing cases for:
   - Save disabled when the name is blank or whitespace-only (AC-05).
   - Save disabled while `saving` is true and a second press does not call `onCreate` twice (AC-05).
   - Cancel on a clean draft calls `onDone` immediately with no alert (AC-03).
   - Cancel on a dirty draft shows an alert "Keep editing / Discard"; "Keep editing" keeps the draft; "Discard" resets fields and calls `onDone` (AC-02).
   - Inline error from the caller is shown and the typed name is kept (AC-08).
   - Cancel is disabled while `saving` is true; pressing it does not call `onDone` or show the alert (AC-11).
   - `requestDismiss()` on the imperative handle behaves like Cancel: clean draft closes, dirty draft shows the alert, and nothing happens while `saving` (AC-02, AC-11). Containers use this for Android back and backdrop.
   - The currency picker is the existing `CurrencyPicker` with the "Reporting currency" label and the `defaultWorkspaceDisplayFormats(currency).numberFormat` hint (AC-10).
2. Run it and confirm it fails because the component does not exist yet:
   `pnpm --filter @expense/mobile test -- CreateWorkspaceForm`

## Implementation
- Props: `onCreate(name: string, currency: string): Promise<void>`, `onDone(): void`, `error?: string`, `saving?: boolean`.
- Imperative handle (via `forwardRef` and `useImperativeHandle`): `requestDismiss(): void`. Containers call it from Android back and backdrop so every dismissal path uses the same rules.
- Fields: name input (`accessibilityLabel="Workspace name"`), `CurrencyPicker` from `./CurrencyPicker` (default `INR`, label "Reporting currency", number-format hint from `defaultWorkspaceDisplayFormats`), Save (`accessibilityLabel="Save workspace"`), Cancel (`accessibilityLabel="Cancel"`, disabled while `saving`).
- Dirty check: `name.trim() !== "" || currency !== "INR"`.
- `requestDismiss()` while `saving` does nothing (AC-11).
- Save disabled when the name is blank or `saving` is true. Use a local `submitting` guard so a double tap cannot call `onCreate` twice.
- Keep the draft on failure; `onCreate` rejecting must not clear fields.
- Reset is performed by the form on Discard. Containers reset it when they reopen (task 002 and 003).

## Completion criteria
- The new tests pass: `pnpm --filter @expense/mobile test -- CreateWorkspaceForm`.
- `pnpm --filter @expense/mobile typecheck` passes.
- `pnpm --filter @expense/mobile lint` passes.
- The component has no monetary calculations; currency is passed through unchanged.
- Comments only where the dirty rule or the double-submit guard needs clarification.

Set this task to `done` only after the above passes.
