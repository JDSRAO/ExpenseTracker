**Status:** pending

# 002 - Tab and Workspace Continuity

[Back to plan](../plan.md)

## Prerequisites

- [001 - Shared motion foundation](001-shared-motion-foundation.md)

## Goal

Improve the continuity of primary tab selection and workspace switching without changing navigation,
tabs, routes, or workspace data behavior.

## Files and packages to inspect

- [App.tsx](../../../../../apps/mobile/src/App.tsx)
- [App.navigation.test.tsx](../../../../../apps/mobile/src/App.navigation.test.tsx)
- [WorkspaceSwitcherSheet.tsx](../../../../../apps/mobile/src/components/WorkspaceSwitcherSheet.tsx)
- [WorkspaceSwitcherSheet.test.tsx](../../../../../apps/mobile/src/components/WorkspaceSwitcherSheet.test.tsx)
- [WorkspaceHeader.tsx](../../../../../apps/mobile/src/components/WorkspaceHeader.tsx)

## Outcomes

- Add restrained tab selected-state feedback.
- Preserve the Workspace tab as an action sheet trigger.
- Add workspace-dependent content continuity and stable sheet entrance/exit behavior.
- Preserve dirty-draft, cancellation, and workspace selection behavior.
- Keep Android Back, iOS edge swipe, and modal dismissal usable.

## Test-first

Update navigation and workspace-switcher tests to verify route selection, sheet close behavior,
selected state, and reduced-motion mode.

Before implementation, run:

- `pnpm --filter @expense/mobile test -- src/App.navigation.test.tsx src/components/WorkspaceSwitcherSheet.test.tsx`

## Verification

- `pnpm --filter @expense/mobile test -- src/App.navigation.test.tsx src/components/WorkspaceSwitcherSheet.test.tsx`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`

## Completion criteria

- Tab and workspace state changes remain immediate and legible.
- No workspace or navigation behavior is changed.
- Reduced-motion paths use fade/instant transitions.
