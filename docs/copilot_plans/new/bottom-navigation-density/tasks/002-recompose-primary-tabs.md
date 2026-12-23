**Status:** pending

# 002 - Recompose Primary Tabs

[Back to plan](../plan.md)

## Dependencies

- [001 - Audit navigation routes](001-audit-navigation-routes.md)

## Goal

Remove Settings from the bottom tab navigator and retain five primary destinations.

## Files and packages to inspect

- [App.tsx](../../../../../apps/mobile/src/App.tsx)
- [navigation/types.ts](../../../../../apps/mobile/src/navigation/types.ts)

## Outcomes

- Configure Overview, Transactions, Budgets, Accounts, and Reports as primary tabs.
- Remove Settings from `TabsParamList` only if no existing navigator dependency requires it.
- Preserve tab labels, icons, active colors, and accessibility labels.
- Preserve existing stack route for Settings.
- Keep the tab bar at platform-native minimum sizes.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- Bottom navigation contains five destinations.
- Existing tab names or route contracts remain stable where practical.
- Settings has no dangling tab dependency.
