# 003 - Add Workspace tab

**Status:** pending

Back to [plan](../plan.md).

## Prerequisites

- [001 - Extract workspace switcher sheet](001-extract-workspace-switcher-sheet.md): the Workspace tab reuses the sheet.
- [002 - Reorder tabs and remove Overview](002-reorder-tabs-and-remove-overview.md): defines the final tab list.

## Goal

Add a Workspace tab as the last tab in [App.tsx](../../../../../apps/mobile/src/App.tsx). Tapping it opens the switcher sheet and does not remain selected.

## Scope

- Add a `Workspace` `Tab.Screen` after Accounts, with a workspace icon and label "Workspace".
- Intercept `tabPress` with a `listener` that calls `event.preventDefault()` and opens the sheet from `Tabs` state.
- Render `WorkspaceSwitcherSheet` from `Tabs`, with `onClose` clearing the state.
- Keep the currently selected content tab selected after the sheet closes.
- Add `Workspace` to `TabsParamList` in [navigation/types.ts](../../../../../apps/mobile/src/navigation/types.ts) with type `undefined`.

## Invariants

- The sheet works identically from the header pill and the Workspace tab.
- Accessibility: the tab has an accessible label that states it opens workspace switching.

## Verification

- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile test -- App.navigation WorkspaceHeader`

## Completion criteria

- Tapping Workspace opens the sheet and the previous content tab stays active (AC2).
- Tab order is Reports, Transactions, Budgets, Accounts, Workspace (AC1).
- Task status changed to `done` in this file and in the plan.
