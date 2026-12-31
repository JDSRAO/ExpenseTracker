**Status:** pending

# 004 - Implement category and account drilldowns

[Back to plan](../plan.md)

## Prerequisites

- [002 - Build reports overview](002-build-reports-overview.md)
- [003 - Add report detail route](003-add-report-detail-route.md)

## Goal

Make Categories and Accounts useful drill-down routes with exact repository/report-derived values.

## Files and packages to inspect

- [AccountSpendingChart.tsx](../../../../../apps/mobile/src/components/AccountSpendingChart.tsx)
- [ReportsScreen.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.tsx)
- [reporting package](../../../../../packages/reporting/src/index.ts)
- [category hierarchy](../../../../../packages/domain/src/categoryHierarchy.ts)

## Outcomes

- Category detail shows exact category totals and supporting category context.
- Account detail shows exact source-account spending and account balance context as separate concepts.
- Matching source transactions can be opened from category/account slices when an existing ledger lookup
  supports them; period, reporting currency, and applied filters remain visible in the destination.
- Archived accounts remain explicitly labeled.
- Drill-down targets do not introduce UI-side money, currency, or classification calculations.

## Test-first change

Add report/detail tests using existing exact-value fixtures. The invariant is that category/account totals match the reporting package and remain stable after period/filter changes.

Focused test command:

- `pnpm --filter @expense/mobile test -- src/screens/ReportsScreen.test.tsx`
- `pnpm --filter @expense/reporting test`

## Verification

- `pnpm --filter @expense/mobile test -- src/screens/ReportsScreen.test.tsx`
- `pnpm --filter @expense/reporting test`
- `pnpm test:accounting`

## Completion criteria

- Every category/account row has exact text.
- Refund, card liability, and account balance meanings remain distinct.
- No React Native code performs minor-unit arithmetic or currency conversion.
