# 002 - Wire header picker to shared form

**Status:** pending

Plan: [../plan.md](../plan.md)

## Goal
Replace the inline create form in the header picker with `CreateWorkspaceForm`, and reset its draft each time it is opened or closed.

## Prerequisites
- [001 - Extract shared create-workspace form](001-extract-shared-create-workspace-form.md): the form component must exist.

## Scope and files to inspect
- [apps/mobile/src/components/WorkspaceHeader.tsx](../../../../../apps/mobile/src/components/WorkspaceHeader.tsx): `addWorkspace` (about lines 27–46) and the create form (about lines 220–250).
- [apps/mobile/src/components/WorkspaceHeader.test.tsx](../../../../../apps/mobile/src/components/WorkspaceHeader.test.tsx): existing tests and the `pressableByLabel("Create workspace")` helper (about line 155).
- `apps/mobile/src/components/CreateWorkspaceForm.tsx`: created in task 001.

## Test first
1. Add failing cases to `WorkspaceHeader.test.tsx`:
   - The create form shows a Cancel button (AC-01).
   - Cancel with a dirty draft shows the discard alert; Discard closes the form and clears the draft (AC-02, AC-04).
   - Reopening the form after a discard shows a blank name and `INR` (AC-04).
   - A failed `createWorkspace` shows the error and keeps the typed name (AC-08).
   - Android back and backdrop both call the form's `requestDismiss()`: a dirty draft shows the discard alert, and nothing happens while saving (AC-02, AC-11).
   - The header's currency picker shows the "Reporting currency" label (AC-10).
2. Run and confirm the new cases fail for the stated reason:
   `pnpm --filter @expense/mobile test -- WorkspaceHeader`

## Implementation
- Render `CreateWorkspaceForm` in place of the inline fields and Save button.
- Pass `onCreate` that calls `createWorkspace(name, currency)` and closes the picker on success.
- Pass `onDone` that closes the picker and clears `error`.
- Remove the old `adding`/`name`/`currency` state from the container once the form owns it, keeping only what the picker needs.
- Clear `error` whenever the picker closes, so stale errors do not reappear.
- Replace the header's `onRequestClose={() => setOpen(false)}` with a handler that calls the form's `requestDismiss()` through a ref. Use the same handler for the backdrop, so back and backdrop cannot bypass the dirty-draft alert.

## Completion criteria
- `pnpm --filter @expense/mobile test -- WorkspaceHeader` passes.
- `pnpm --filter @expense/mobile typecheck` passes.
- Existing header tests still pass, including workspace switching.
- No duplicate create logic remains in `WorkspaceHeader.tsx`.

Set this task to `done` only after the above passes.
