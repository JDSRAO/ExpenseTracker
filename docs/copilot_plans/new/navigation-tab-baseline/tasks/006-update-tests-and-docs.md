# 006 - Update tests and docs

**Status:** pending

Back to [plan](../plan.md).

## Prerequisites

- [001 - Extract workspace switcher sheet](001-extract-workspace-switcher-sheet.md)
- [002 - Reorder tabs and remove Overview](002-reorder-tabs-and-remove-overview.md)
- [003 - Add Workspace tab](003-add-workspace-tab.md)
- [004 - Relocate available-to-spend hero to Budgets](004-relocate-available-to-spend.md)
- [005 - Add FAB to primary tabs](005-add-fab-to-primary-tabs.md)

## Goal

Update tests and documentation that reference Overview, and remove tests for the deleted screen.

## Scope

- Delete [DashboardScreen.test.tsx](../../../../../apps/mobile/src/screens/DashboardScreen.test.tsx) and its mocks.
- Update [App.navigation.test.tsx](../../../../../apps/mobile/src/App.navigation.test.tsx): tab order, initial route, Workspace tabPress, and removal of Overview expectations.
- Update [layoutVerification.test.ts](../../../../../apps/mobile/src/layoutVerification.test.ts): remove `DashboardScreen.tsx` entries; add Budgets and Accounts where layout is checked.
- Update [WorkspaceHeader.test.tsx](../../../../../apps/mobile/src/components/WorkspaceHeader.test.tsx) only where the extracted sheet changes test targets. Do not weaken assertions.
- Update [period.test.ts](../../../../../apps/mobile/src/data/period.test.ts): remove the "Overview headings" assertion or rename it to match the Reports heading.
- Documentation updates are handled in [007 - Update relevant documentation](007-update-relevant-documentation.md), not here.

## Invariants

- Tests assert behavior, not implementation constants.
- No accounting test changes are needed; no accounting logic changes.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/mobile lint`
- Search `apps/mobile/src` for `Dashboard` and `Overview`; only intentional results remain.

## Completion criteria

- Full mobile test suite passes.
- No stale Overview references remain in code or tests.
- Task status changed to `done` in this file and in the plan.
