# 004 - Cross-surface journey tests

**Status:** pending

Plan: [../plan.md](../plan.md)

## Goal
Prove that the create-workspace journey behaves the same from the header picker and the global switcher, covering every dismissal path.

## Prerequisites
- [002 - Wire header picker to shared form](002-wire-header-picker-create-form.md): the header surface must be wired.
- [003 - Wire switcher sheet to shared form](003-wire-switcher-create-form.md): the switcher surface must be wired.

## Scope and files to inspect
- [apps/mobile/src/components/WorkspaceHeader.test.tsx](../../../../../apps/mobile/src/components/WorkspaceHeader.test.tsx) and `WorkspaceSwitcherSheet.test.tsx`: the existing suites from tasks 002 and 003.
- [apps/mobile/src/App.navigation.test.tsx](../../../../../apps/mobile/src/App.navigation.test.tsx): add the settings-navigation dismissal case here, since it needs the navigator.

Do not duplicate the form-level cases already covered in `CreateWorkspaceForm.test.tsx`. Keep this task to surface-level journey coverage.

## Test first
1. Add a shared case table that runs the same journey against both surfaces (AC-06):
   - Open, type a name, change currency, Save: the workspace is created with the chosen currency.
   - Cancel on a clean draft closes immediately.
   - Dirty draft plus each dismissal path (Cancel, close, backdrop, Android back) shows the discard alert.
   - Dirty draft plus navigating away from settings shows the discard alert (App navigation test).
2. Run them first and confirm the settings-navigation and backdrop cases fail before adjustments where applicable:
   `pnpm --filter @expense/mobile test -- WorkspaceHeader WorkspaceSwitcherSheet App.navigation`

## Implementation
- Only adjust production code if a journey case fails. Fixes belong in the owning container or the shared form, not in the test.
- Make sure every dismissal path routes through the same guard in the shared form.

## Completion criteria
- `pnpm --filter @expense/mobile test -- WorkspaceHeader WorkspaceSwitcherSheet App.navigation` passes.
- Each dismissal path in the plan has a passing case.
- No test case is duplicated between the two surface suites.

Set this task to `done` only after the above passes.
