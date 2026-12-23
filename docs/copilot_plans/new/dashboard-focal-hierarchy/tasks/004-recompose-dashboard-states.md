**Status:** pending

# 004 - Recompose Dashboard States

[Back to plan](../plan.md)

## Dependencies

- [001 - Audit dashboard hierarchy](001-audit-dashboard-hierarchy.md)
- [002 - Add dashboard primitives](002-add-dashboard-primitives.md)

## Goal

Make loading, empty, error, custom-range, and unavailable-budget states accurate and recoverable.

## Files and packages to inspect

- [DashboardScreen.tsx](../../../../../apps/mobile/src/screens/DashboardScreen.tsx)
- [DashboardScreen.test.tsx](../../../../../apps/mobile/src/screens/DashboardScreen.test.tsx)
- [components.tsx](../../../../../packages/ui/src/components.tsx)

## Outcomes

- Loading does not replace known context with misleading values.
- Empty data explains the next action and does not imply an active budget.
- Error copy identifies that the overview is unavailable and offers retry.
- Custom-range validation remains visible and linked to the end-date field.
- Pull-to-refresh remains functional.
- Currency and source context remain clear.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- Every state has clear primary, secondary, and recovery actions.
- No missing or unavailable value is presented as an actual financial zero.
- Existing retry and custom-range behavior remains usable.
