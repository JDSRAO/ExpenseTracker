**Status:** pending

# 005 - Update Dashboard Tests

[Back to plan](../plan.md)

## Dependencies

- [003 - Recompose populated dashboard](003-recompose-populated-dashboard.md)
- [004 - Recompose dashboard states](004-recompose-dashboard-states.md)

## Goal

Cover intentional dashboard hierarchy and state behavior with focused tests.

## Files and packages to inspect

- [DashboardScreen.test.tsx](../../../../../apps/mobile/src/screens/DashboardScreen.test.tsx)
- [DashboardScreen.tsx](../../../../../apps/mobile/src/screens/DashboardScreen.tsx)

## Outcomes

- Test the populated primary hierarchy.
- Test last-month and custom-range interactions.
- Test invalid custom ranges.
- Test empty and unavailable states.
- Test retry and refresh behavior where exposed.
- Test that repository-derived labels and values remain displayed.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm test:accounting`

## Completion criteria

- Focused tests fail without the hierarchy behavior.
- Tests assert visible behavior and state recovery, not implementation constants.
- Existing accounting invariants remain covered by the accounting suite.
