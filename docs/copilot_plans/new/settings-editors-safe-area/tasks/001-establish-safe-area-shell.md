**Status:** pending

# 001 - Establish Safe-Area Shell

[Back to plan](../plan.md)

## Dependencies

No prerequisites.

## Goal

Make app-root safe-area and system-bar behavior consistent across tabs, stack screens, modals,
headers, and scroll containers.

## Prerequisites

No package or behavior decisions remain unresolved.

## Files and packages to inspect

- [App.tsx](../../../../../apps/mobile/src/App.tsx)
- [components.tsx](../../../../../packages/ui/src/components.tsx)
- [WorkspaceHeader.tsx](../../../../../apps/mobile/src/components/WorkspaceHeader.tsx)
- [layoutVerification.test.ts](../../../../../apps/mobile/src/layoutVerification.test.ts)
- [app.json](../../../../../apps/mobile/app.json)
- `@expense/mobile` package metadata

## Outcomes

- Add `SafeAreaProvider` at the app root if it is not already provided transitively.
- Establish shared top/bottom safe-area behavior for regular screens and modals.
- Configure Android edge-to-edge and status/navigation-bar presentation from the active theme.
- Replace fixed-only overlap-prone offsets in custom tab/modal/layout surfaces where runtime
  insets are required.
- Preserve existing navigation and theme behavior.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- App content is not covered by status or gesture/navigation areas.
- Shared and custom modal surfaces use runtime-safe inset behavior.
- Theme status-bar styling remains consistent.
- Existing layout/navigation tests remain passing.
