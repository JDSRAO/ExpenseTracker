# 002 - Reorder tabs and remove Overview

**Status:** pending

Back to [plan](../plan.md).

## Prerequisites

None.

## Goal

In [App.tsx](../../../../../apps/mobile/src/App.tsx), remove the `Dashboard` (Overview) tab, reorder the remaining tabs to Reports, Transactions, Budgets, Accounts, and make Reports the initial route.

## Scope

- Delete the `Dashboard` `Tab.Screen` (lines around 116–120) and its `DashboardScreen` import.
- Remove `Dashboard: undefined` from [navigation/types.ts](../../../../../apps/mobile/src/navigation/types.ts).
- Reorder `Tab.Screen` entries: Reports, Transactions, Budgets, Accounts. Set `initialRouteName="Reports"`.
- Leave the Workspace tab to [task 003](003-add-workspace-tab.md).
- Keep `tabBarItemStyle` and `tabBarLabelStyle` unless layout checks require a change (see AC7).

## Invariants

- Settings, FastEntry, and other stack routes are unchanged.
- Notification-driven navigation to FastEntry still works.

## Verification

- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile test -- App.navigation layoutVerification`

## Completion criteria

- No `Dashboard` route name remains in `apps/mobile/src` outside the deleted screen.
- Tab order and initial route match the plan.
- Task status changed to `done` in this file and in the plan.
