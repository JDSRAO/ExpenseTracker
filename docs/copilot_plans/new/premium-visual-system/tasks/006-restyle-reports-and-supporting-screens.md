**Status:** pending

# 006 - Restyle Reports and Supporting Screens

[Back to plan](../plan.md)

## Prerequisites

- [002 - Audit affected surfaces](002-audit-affected-surfaces.md)
- [003 - Add shared UI primitives](003-add-shared-ui-primitives.md)

## Goal

Apply the shared hierarchy to reports and supporting screens without changing data or navigation.

## Files and packages to inspect

- [ReportsScreen.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.tsx)
- [AccountsScreen.tsx](../../../../../apps/mobile/src/screens/AccountsScreen.tsx)
- [BudgetsScreen.tsx](../../../../../apps/mobile/src/screens/BudgetsScreen.tsx)
- [SettingsScreen.tsx](../../../../../apps/mobile/src/screens/SettingsScreen.tsx)
- [ReportsScreen.test.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.test.tsx)
- [AccountsScreen.test.tsx](../../../../../apps/mobile/src/screens/AccountsScreen.test.tsx)

## Outcomes

- Lead reports with one selected report total or title, not a grid of equal report chips.
- Use grouped ranked lists or compact data rows for report output.
- Use grouped account/budget records with no nested cards.
- Keep settings grouped and predictable.
- Preserve export, filter, empty/error, retry, and destructive confirmation behavior.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- Report and supporting-screen hierarchy is consistent with the shared roles.
- Existing actions and financial context remain unchanged.
- Empty, unavailable, loading, and export states remain understandable.
