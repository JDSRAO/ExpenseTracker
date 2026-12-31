**Status:** pending

# 006 - Add empty recovery and accessibility states

[Back to plan](../plan.md)

## Prerequisites

- [002 - Build reports overview](002-build-reports-overview.md)
- [003 - Add report detail route](003-add-report-detail-route.md)

## Goal

Complete loading, empty, error, custom-range, export, and accessibility behavior across overview and detail.

## Files and packages to inspect

- [ReportsScreen.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.tsx)
- [ReportsScreen.test.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.test.tsx)
- [database recovery patterns](../../../../../apps/mobile/src)

## Outcomes

- Add clear loading, no posted data, no filter matches, unavailable report, and export states.
- Provide working next actions for empty and recovery states.
- Confirm text, labels, contrast, selected state, and touch targets.
- Ensure charts always have exact-text equivalents.

## Test-first change

Update mobile tests for no-data, no-match, unavailable, custom-range, and export states. The invariant is that every state names its recovery action and never offers a false success.

## Verification

- `pnpm --filter @expense/mobile test -- src/screens/ReportsScreen.test.tsx`
- `pnpm --filter @expense/mobile lint`
- `pnpm --filter @expense/mobile typecheck`

## Completion criteria

- No state is discoverable only by color or a decorative chart.
- Retrying or changing filters has no silent or destructive effect.
- Empty states explain the next useful action.
