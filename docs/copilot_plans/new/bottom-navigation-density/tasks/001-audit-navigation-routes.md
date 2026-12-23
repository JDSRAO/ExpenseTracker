**Status:** pending

# 001 - Audit Navigation Routes

[Back to plan](../plan.md)

## Goal

Inventory tab destinations, stack routes, deep navigation, and Settings entry paths before changing
the navigator.

## Prerequisites

None.

## Files and packages to inspect

- [App.tsx](../../../../../apps/mobile/src/App.tsx)
- [navigation/types.ts](../../../../../apps/mobile/src/navigation/types.ts)
- [SettingsScreen.tsx](../../../../../apps/mobile/src/screens/SettingsScreen.tsx)
- [AccountsScreen.tsx](../../../../../apps/mobile/src/screens/AccountsScreen.tsx)
- [TransactionDetailScreen.tsx](../../../../../apps/mobile/src/screens/TransactionDetailScreen.tsx)

## Outcomes

- List every existing bottom-tab and root-stack route.
- Identify Settings navigation assumptions and direct nested routes.
- Confirm that lower-frequency tools remain reachable after Settings leaves the tab bar.
- Identify tests that need navigation-type updates.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`

## Completion criteria

- No existing route or feature is omitted.
- The five primary tabs and the Settings replacement entry are explicit.
- No accounting or data behavior is included in scope.
