**Status:** pending

# 004 - Add Navigation Tests

[Back to plan](../plan.md)

## Dependencies

- [002 - Recompose primary tabs](002-recompose-primary-tabs.md)
- [003 - Add Settings entry point](003-add-settings-entry-point.md)

## Goal

Prevent route or navigation regressions when the tab structure changes.

## Files and packages to inspect

- [App.tsx](../../../../../apps/mobile/src/App.tsx)
- [navigation/types.ts](../../../../../apps/mobile/src/navigation/types.ts)
- Existing mobile screen tests under [apps/mobile/src](../../../../../apps/mobile/src).
- [SettingsScreen.test.tsx](../../../../../apps/mobile/src/screens/SettingsScreen.test.tsx)

## Outcomes

- Test that exactly five primary tabs are configured.
- Test Settings can be opened and closed.
- Test selected-tab and back-navigation state.
- Test direct root-stack routes remain reachable.
- Test that lower-frequency routes remain reachable from existing screens.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- Tests fail if Settings or a lower-frequency route becomes inaccessible.
- Tests assert navigation behavior rather than icon or framework constants.
