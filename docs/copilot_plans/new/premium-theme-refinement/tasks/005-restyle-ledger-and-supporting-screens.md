**Status:** pending

# 005 - Restyle Ledger and Supporting Screens

[Back to plan](../plan.md)

## Prerequisites

- [003 - Implement shared theme roles](003-implement-shared-theme-roles.md)

## Goal

Apply the palette to transaction lists, budgets, accounts, reports, settings, and existing menus,
modals, sheets, and confirmations.

## Files and packages to inspect

- [TransactionsScreen.tsx](../../../../../apps/mobile/src/screens/TransactionsScreen.tsx)
- [BudgetsScreen.tsx](../../../../../apps/mobile/src/screens/BudgetsScreen.tsx)
- [AccountsScreen.tsx](../../../../../apps/mobile/src/screens/AccountsScreen.tsx)
- [ReportsScreen.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.tsx)
- [SettingsScreen.tsx](../../../../../apps/mobile/src/screens/SettingsScreen.tsx)
- [WorkspaceHeader.tsx](../../../../../apps/mobile/src/components/WorkspaceHeader.tsx)

## Outcomes

- Ledger rows use separators and theme-aware tonal surfaces rather than nested cards.
- Budgets, accounts, and reports retain clear hierarchy and semantic status meaning.
- Settings remain grouped and platform-familiar.
- Dropdown and workspace menus use consistent modal surfaces and dismissal behavior.
- Destructive confirmations retain danger semantics.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/ui test`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- Affected screen tests pass.
- No finance actions or navigation destinations changed.
- Empty, loading, unavailable, export, retry, and confirmation states remain usable.
