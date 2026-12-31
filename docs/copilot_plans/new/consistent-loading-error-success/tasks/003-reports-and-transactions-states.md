**Status:** pending

# 003 - Apply Foundation to Reports and Transactions

[Back to plan](../plan.md)

## Prerequisites

- [002 - Add shared state primitives](002-add-shared-state-primitives.md)

## Goal

Make report and transaction loading, refresh, empty, filter-no-match, and unavailable states
consistent and understandable.

## Files and packages to inspect

- [ReportsScreen.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.tsx)
- [ReportsScreen.test.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.test.tsx)
- [ReportDetailScreen.tsx](../../../../../apps/mobile/src/screens/ReportDetailScreen.tsx)
- [ReportDetailScreen.test.tsx](../../../../../apps/mobile/src/screens/ReportDetailScreen.test.tsx)
- [TransactionsScreen.tsx](../../../../../apps/mobile/src/screens/TransactionsScreen.tsx)
- [TransactionsScreen.test.tsx](../../../../../apps/mobile/src/screens/TransactionsScreen.test.tsx)

## Outcomes

- Preserve report data during a refresh instead of replacing the layout with an unrelated spinner.
- Distinguish no report matches from unavailable report data.
- Distinguish no transaction matches from unavailable transaction data.
- Reuse existing retry and restore behavior.
- Preserve active filters and existing search context.

## Test-first

Update the focused report, report-detail, and transaction tests to cover loading, empty,
filter-no-match, unavailable, retry, and ready states.

Before implementation, run:

- `pnpm --filter @expense/mobile test -- src/screens/ReportsScreen.test.tsx src/screens/ReportDetailScreen.test.tsx src/screens/TransactionsScreen.test.tsx`

## Verification

- `pnpm --filter @expense/mobile test -- src/screens/ReportsScreen.test.tsx src/screens/ReportDetailScreen.test.tsx src/screens/TransactionsScreen.test.tsx`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`

## Completion criteria

- Report and transaction states are visually and verbally distinct.
- Existing filters, search, and exact values remain intact.
- Unavailable data exposes only supported recovery actions.
