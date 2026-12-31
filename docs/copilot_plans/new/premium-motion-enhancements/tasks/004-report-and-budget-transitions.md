**Status:** pending

# 004 - Report and Budget Transitions

[Back to plan](../plan.md)

## Prerequisites

- [001 - Shared motion foundation](001-shared-motion-foundation.md)

## Goal

Make report filter, period, and budget progress changes feel continuous without changing ledger or
report values.

## Files and packages to inspect

- [ReportsScreen.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.tsx)
- [ReportsScreen.test.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.test.tsx)
- [ReportDetailScreen.tsx](../../../../../apps/mobile/src/screens/ReportDetailScreen.tsx)
- [BudgetsScreen.tsx](../../../../../apps/mobile/src/screens/BudgetsScreen.tsx)
- [BudgetsScreen.test.tsx](../../../../../apps/mobile/src/screens/BudgetsScreen.test.tsx)

## Outcomes

- Cross-fade reported totals and filter summaries when period/filter state changes.
- Preserve loading, empty, error, and unavailable content.
- Animate budget progress bars once to the reported utilization percentage.
- Keep exact labels and report values sourced from existing report/read-model packages.
- Avoid hiding or replacing values with decorative animation.

## Test-first

Update report and budget tests to verify loading/loaded state, period/filter changes, utilization,
warning/exceeded states, and reduce-motion behavior.

Before implementation, run:

- `pnpm --filter @expense/mobile test -- src/screens/ReportsScreen.test.tsx src/screens/BudgetsScreen.test.tsx`

## Verification

- `pnpm --filter @expense/mobile test -- src/screens/ReportsScreen.test.tsx src/screens/BudgetsScreen.test.tsx`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`

## Completion criteria

- Report and budget values never animate by locally calculating or counting money.
- Loading and error states remain readable.
- Progress animation stops or resolves at the exact reported value.
