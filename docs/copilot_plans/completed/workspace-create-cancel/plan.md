# Workspace creation cancel and consistent journey

**Status:** completed

## Goal and user value
Give users a Cancel action when creating a workspace, protect unsaved input, and make the "add workspace" journey identical wherever it is opened (header workspace picker and global workspace switcher sheet).

## Scope
- Shared create-workspace form used by both surfaces: name field, currency picker, Save, Cancel.
- Dirty-draft protection on every dismissal path.
- Reset of draft, error, and busy state on close, so stale input never reappears.
- Save disabled while the name is blank or a save is in progress; double submission blocked.
- Currency picker on the switcher sheet, matching the header (see Decisions). Both surfaces use the existing [CurrencyPicker](../../../../apps/mobile/src/components/CurrencyPicker.tsx) with the same "Reporting currency" label and the same `defaultWorkspaceDisplayFormats(currency).numberFormat` hint. No new currency list.

## Exclusions
- No change to `createWorkspace` in the repository or `FinanceProvider`; the blank-name rule (`Workspace name is required.`) is already enforced there and is only mirrored in the UI.
- No ledger, accounting, or migration changes. `pnpm test:accounting` is not required.
- No roadmap or ADR changes.
- No new workspace features (renaming, deletion, sharing).

## Assumptions and decisions
- **Dirty draft** means `name.trim() !== ""` or `currency !== "INR"` (default currency is `INR`).
- **Dismissal with a dirty draft** (Cancel, close, backdrop, Android back, navigating away from settings) shows an alert "Keep editing / Discard". Discard closes and resets the draft.
- **Clean draft:** Cancel closes immediately.
- **Blank name:** Save is disabled; the repository's own validation remains the backstop.
- **Currency on both surfaces:** the user asked for the same journey everywhere, so the switcher gains the currency picker that the header already has. Default stays `INR`.
- **Focus:** after Cancel or Discard in the switcher, focus returns to the "Create workspace" tile.
- **Presentation may differ, behaviour may not.** The header uses a `pageSheet` modal and the switcher a bottom sheet. "Same journey" means identical fields, labels, validation, Save/Cancel behaviour, dismissal guard, and reset. Container chrome stays as it is.
- **Dismissal is blocked while saving.** Cancel, Android back, and backdrop are ignored until the save settles. This prevents a save from completing after the user has discarded the form.
- **Draft lifetime is per container instance.** The header is rendered on about ten screens, so each instance keeps its own draft. Discard and successful save both reset it, so no draft carries between screens.
- **Android back goes through the guard.** The header currently uses `onRequestClose={() => setOpen(false)}`, which would bypass the dirty check. It must route through the same dismiss handler as Cancel.

## Current behavior (verified)
- [apps/mobile/src/components/WorkspaceHeader.tsx](../../../../apps/mobile/src/components/WorkspaceHeader.tsx): `Modal` (`pageSheet`) with state `adding`, `name`, `currency`, `error`. No Cancel, no `saving` state, no dirty guard. Passes currency to `createWorkspace`. Used on about ten screens.
- [apps/mobile/src/components/WorkspaceSwitcherSheet.tsx](../../../../apps/mobile/src/components/WorkspaceSwitcherSheet.tsx): transparent bottom-sheet `Modal` with `saving`, `busy` on Save, `focusNode`, `panelHeadingRef`. No Cancel, no currency picker. Calls `createWorkspace(name)` without currency. Mounted in [apps/mobile/src/App.tsx](../../../../apps/mobile/src/App.tsx).
- Both components stay mounted while hidden, so draft state survives a close.
- Reference pattern: [apps/mobile/src/screens/AccountEditorScreen.tsx](../../../../apps/mobile/src/screens/AccountEditorScreen.tsx) uses the "Keep editing / Discard" alert and a clean-draft Cancel that exits immediately.
- Repository: [apps/mobile/src/data/sqliteRepository.ts](../../../../apps/mobile/src/data/sqliteRepository.ts) `createWorkspace` (around line 536) rejects blank names and validates currency.

## Proposed architecture and ownership
- Owner: mobile UI only (`apps/mobile`). No domain, ledger, database, or sync package changes.
- New shared component `apps/mobile/src/components/CreateWorkspaceForm.tsx` owns the fields, Save/Cancel, dirty check, and discard alert. It receives `onCreate(name, currency)` and `onDone()`, and shows the save error it is given.
- Each container (`WorkspaceHeader`, `WorkspaceSwitcherSheet`) keeps its own `Modal`, visibility, and focus logic, and passes the form its callbacks.
- Data flow is unchanged: form -> container -> `useFinance().createWorkspace(name, currency)` -> repository.
- Verify, do not assume, that a successful `createWorkspace` makes the new workspace the active one. The header currently does not call `selectWorkspace` after creating, so the tasks must confirm the active workspace after save on both surfaces.

## End-to-end UX flow
1. User taps "Create workspace" (header picker or switcher tile).
2. Form opens with blank name and `INR`. Save is disabled.
3. User types a name, optionally changes currency, taps Save. Button shows busy state; a second tap is ignored.
4. On success: draft resets, sheet closes, new workspace is selected.
5. On failure: the repository error is shown inline; the draft is kept so the user can correct it.
6. Cancel (or any dismissal):
   - Clean draft: closes immediately.
   - Dirty draft: alert "Keep editing" returns to the form; "Discard" resets and closes.
7. Switcher only: after close, focus returns to the "Create workspace" tile.

States: empty (blank name, Save disabled), editing, saving (busy, fields not editable), error (inline message, draft kept), success (closed and reset).

## Accessibility
- Cancel, Save, and the currency control have explicit accessibility labels.
- Save shows a busy state and is announced as disabled when unavailable.
- Discard alert buttons are labelled "Keep editing" and "Discard".
- Focus returns to the tile after the switcher closes.

## Risks and recovery
- Forgetting one dismissal path (Android back, backdrop, settings navigation) would lose input. Covered by an explicit test per path in task 004.
- A failed save must not clear the draft. Covered by tests in tasks 002 and 003.
- The switcher currency addition changes its layout; verify on a narrow width.
- The header's `CurrencyPicker` may be too wide for the bottom sheet. If so, keep the picker and let it wrap; do not shrink the touch target below the minimum.
- A partially saved workspace could appear if the save fails after the row is written. Confirm in task 001 that the repository write is atomic, and cover the failure path with a test.

## Ordered tasks and dependencies
1. [001 - Extract shared create-workspace form](tasks/001-extract-shared-create-workspace-form.md): independent; prerequisites: none.
2. [002 - Wire header picker to shared form](tasks/002-wire-header-picker-create-form.md): depends on [001](tasks/001-extract-shared-create-workspace-form.md), because it consumes the form.
3. [003 - Wire switcher sheet to shared form](tasks/003-wire-switcher-create-form.md): depends on [001](tasks/001-extract-shared-create-workspace-form.md) and [002](tasks/002-wire-header-picker-create-form.md). It is logically independent of 002, but both wire the same form contract, so 002 settles that contract first to avoid conflicting edits.
4. [004 - Cross-surface journey tests](tasks/004-cross-surface-journey-tests.md): depends on [002](tasks/002-wire-header-picker-create-form.md) and [003](tasks/003-wire-switcher-create-form.md), because it tests both surfaces end to end.
5. [005 - Complete and archive plan](tasks/005-complete-and-archive-plan.md): depends on [001](tasks/001-extract-shared-create-workspace-form.md), [002](tasks/002-wire-header-picker-create-form.md), [003](tasks/003-wire-switcher-create-form.md), and [004](tasks/004-cross-surface-journey-tests.md).

No parallel groups: the tasks share the same form contract and the same two container files.

## Acceptance criteria and traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Both create surfaces show a working Cancel button. | [002](tasks/002-wire-header-picker-create-form.md); [003](tasks/003-wire-switcher-create-form.md) | Tests in `WorkspaceHeader.test.tsx` and `WorkspaceSwitcherSheet.test.tsx`; [004](tasks/004-cross-surface-journey-tests.md) |
| AC-02: A dirty draft asks "Keep editing / Discard" on every dismissal path. | [001](tasks/001-extract-shared-create-workspace-form.md); [002](tasks/002-wire-header-picker-create-form.md); [003](tasks/003-wire-switcher-create-form.md) | Form tests in `CreateWorkspaceForm.test.tsx`; container tests; [004](tasks/004-cross-surface-journey-tests.md) |
| AC-03: A clean draft closes immediately on Cancel. | [001](tasks/001-extract-shared-create-workspace-form.md); [004](tasks/004-cross-surface-journey-tests.md) | `CreateWorkspaceForm.test.tsx` |
| AC-04: Discard resets name, currency, error, and busy state; reopening shows a blank form. | [002](tasks/002-wire-header-picker-create-form.md); [003](tasks/003-wire-switcher-create-form.md) | Container reopen tests |
| AC-05: Save is disabled for a blank name or while saving; double submission is blocked. | [001](tasks/001-extract-shared-create-workspace-form.md) | `CreateWorkspaceForm.test.tsx` |
| AC-06: Both surfaces expose the same fields (name and currency) and behave identically. | [001](tasks/001-extract-shared-create-workspace-form.md); [003](tasks/003-wire-switcher-create-form.md); [004](tasks/004-cross-surface-journey-tests.md) | [004](tasks/004-cross-surface-journey-tests.md) cross-surface suite |
| AC-07: After Cancel or Discard in the switcher, focus returns to the "Create workspace" tile. | [003](tasks/003-wire-switcher-create-form.md) | Switcher focus test |
| AC-08: A failed save shows the error inline and keeps the draft. | [001](tasks/001-extract-shared-create-workspace-form.md); [002](tasks/002-wire-header-picker-create-form.md); [003](tasks/003-wire-switcher-create-form.md) | Container error tests |
| AC-10: Both surfaces reuse the same `CurrencyPicker`, label, and number-format hint. | [001](tasks/001-extract-shared-create-workspace-form.md); [002](tasks/002-wire-header-picker-create-form.md); [003](tasks/003-wire-switcher-create-form.md) | Form and container tests that assert the shared label and picker |
| AC-11: Cancel, Android back, and backdrop are ignored while a save is in progress. | [001](tasks/001-extract-shared-create-workspace-form.md); [002](tasks/002-wire-header-picker-create-form.md); [003](tasks/003-wire-switcher-create-form.md) | Form and container tests for each dismissal path during save |
| AC-09: Typecheck, lint, and mobile tests pass. | [005](tasks/005-complete-and-archive-plan.md) | `pnpm --filter @expense/mobile typecheck`, `pnpm --filter @expense/mobile lint`, `pnpm --filter @expense/mobile test` |

## Review checklist
- [x] Scope, exclusions, assumptions, and decisions are visible.
- [x] Acceptance criteria map to task files and verification.
- [x] Task links resolve, dependencies agree, and the graph is acyclic.
- [x] Risks and recovery concerns are visible.
