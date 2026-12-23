**Status:** pending

# 001 - Audit Dashboard Hierarchy

[Back to plan](../plan.md)

## Goal

Confirm the exact dashboard reading order and the minimum set of sections and primitives needed.

## Prerequisites

None.

## Files and packages to inspect

- [DashboardScreen.tsx](../../../../../apps/mobile/src/screens/DashboardScreen.tsx)
- [DashboardScreen.test.tsx](../../../../../apps/mobile/src/screens/DashboardScreen.test.tsx)
- [data/types.ts](../../../../../apps/mobile/src/data/types.ts)
- [components.tsx](../../../../../packages/ui/src/components.tsx)
- [theme.tsx](../../../../../packages/ui/src/theme.tsx)

## Outcomes

- Rank primary, secondary, and supporting dashboard content.
- Identify every repeated card that should become hero, strip, group, or row.
- Confirm that period and workspace controls remain secondary.
- Document populated, loading, empty, error, and custom-range structures.
- Keep the scope limited to dashboard composition and shared primitives.

## Verification

- `pnpm --filter @expense/mobile test`
- Source review and rendered dashboard screenshot at the current populated/empty/error state.

## Completion criteria

- One primary value is selected.
- Every dashboard section has a hierarchy role.
- No new finance calculation or data source is proposed.
