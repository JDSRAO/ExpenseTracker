**Status:** pending

# 003 - Add Settings Entry Point

[Back to plan](../plan.md)

## Dependencies

- [001 - Audit navigation routes](001-audit-navigation-routes.md)
- [002 - Recompose primary tabs](002-recompose-primary-tabs.md)

## Goal

Make Settings visible and reachable from app-level UI without crowding primary navigation.

## Files and packages to inspect

- [WorkspaceHeader.tsx](../../../../../apps/mobile/src/components/WorkspaceHeader.tsx)
- [SettingsScreen.tsx](../../../../../apps/mobile/src/screens/SettingsScreen.tsx)
- [App.tsx](../../../../../apps/mobile/src/App.tsx)

## Outcomes

- Add one clear Settings entry to an app-level control or compact menu.
- Preserve all existing Settings sections and destructive-confirmation behavior.
- Keep lower-frequency tools reachable.
- Provide close/back behavior that returns to the originating screen.
- Avoid creating a second global navigation hierarchy.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- Settings is discoverable in one or two taps.
- Existing Settings actions and restore confirmation remain unchanged.
- The replacement entry does not expose a misleading disabled state.
