**Status:** pending

# 004 - Link report management actions

[Back to plan](../plan.md)

## Goal

Provide direct working links from Account and Category analysis to existing management screens.

## Dependencies

- [001 - Update navigation contracts](001-update-navigation-contracts.md)
- [002 - Build Reports landing layout](002-build-reports-landing-layout.md)

## Scope

Use existing navigation and routes:

- Accounts should reach the existing Account management/Workspace Settings flow.
- Categories should reach `Categories`.
- Goals should remain the direct bottom-tab destination.

## Outcomes

- Account tile has a secondary `Manage accounts` action.
- Category tile has a secondary `Manage categories` action.
- Account analysis has a clear Manage accounts action.
- Empty-account and empty-category states link to the relevant management route.
- No management action is present as a disabled or decorative control.

## Test-first step

Update [apps/mobile/src/screens/ReportsScreen.test.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.test.tsx)
and relevant Workspace Settings tests.

Run:

`pnpm --filter @expense/mobile test -- src/screens/ReportsScreen.test.tsx src/screens/WorkspaceSettingsScreen.test.tsx`

The test should fail until direct management navigation is wired.

## Completion criteria

- Direct routes are verified.
- Empty states include a working recovery action.
- Returning to Reports preserves existing report state where practical.
- Focused navigation tests pass.
