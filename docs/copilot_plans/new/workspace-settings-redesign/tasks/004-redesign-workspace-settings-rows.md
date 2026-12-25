# 004 - Redesign workspace settings rows

**Status:** pending

Plan: [Workspace settings redesign](../plan.md)

## Prerequisites

- [001 - Add account opening balance section](001-add-account-opening-balance-section.md): the opening-balance control must exist in the account editor before the inline one is removed.
- [002 - Add account archive action](002-add-account-archive-action.md): the account archive action must exist before the inline one is removed.
- [003 - Add budget archive action](003-add-budget-archive-action.md): the budget archive action must exist before the inline one is removed.

## Goal

Replace the current Workspace settings sections with notification-style rows, each with an icon, a title, a live summary, and a chevron.

## Scope

- [WorkspaceSettingsScreen.tsx](../../../../../apps/mobile/src/screens/WorkspaceSettingsScreen.tsx) only.

## Behavior

- Groups: Money (Accounts, Budgets, Goals), Setup (Categories, Payment modes, Recurring), Planning (Reconciliation).
- Each row shows a summary, for example "2 accounts · 1 liability".
- A separate 44dp `+` button sits beside Accounts and Budgets.
- The header gear comes from `WorkspaceHeader` and is changed in task 005. This task does not add a second gear.
- Keep the "Active workspace" block (name and currency) as a summary line at the top of the screen.
- Remove the "App scope" group and its "App settings" button. The header gear opens App settings instead (assumption, to be confirmed by the user).
- Remove the inline opening-balance form and the inline archive confirmations.
- No Credit card statements row. Card statements stay on Accounts ([AccountsScreen.tsx](../../../../../apps/mobile/src/screens/AccountsScreen.tsx)).
- Row states: loading, empty (no accounts yet), loaded, and per-row error with retry.
- Each row is one button with a full label, for example "Accounts, 2 accounts, 1 liability". Icons are decorative.

## Verification

- Add tests in [WorkspaceSettingsScreen.test.tsx](../../../../../apps/mobile/src/screens/WorkspaceSettingsScreen.test.tsx) for: row labels and summaries, the `+` buttons as separate labeled controls, no card statements row, and the removed inline controls.
- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`

## Completion criteria

- AC-3, AC-4, and AC-6 are met.
- Tests and checks pass.
