**Status:** pending

# 001 - Define report navigation and detail contract

[Back to plan](../plan.md)

## Goal

Define the overview/detail route contract, report-card hierarchy, filter state, and detail parameters before UI implementation.

## Prerequisites

None.

## Files and packages to inspect

- [ReportsScreen.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.tsx)
- [ReportsScreen.test.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.test.tsx)
- [navigation types](../../../../../apps/mobile/src/navigation/types.ts)
- [App.tsx](../../../../../apps/mobile/src/App.tsx)
- [ledger report kinds](../../../../../packages/ledger/src/reports.ts)
- [accounting rules](../../../../../docs/accounting-rules.md)

## Outcomes

- Define primary and advanced report sets.
- Define a typed ReportDetail route with report kind and optional drill-down target.
- Define the filter state contract shared by overview and detail.
- Confirm that Back preserves workspace, period, filters, and selection.
- State that no money calculation or currency inference is added to mobile.

## Test-first change

Add or update navigation/report tests before implementation. The invariant is that selecting a report kind opens the detail route with the same applied filter parameters and the overview returns to the same context.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/mobile typecheck`

## Completion criteria

- Every existing report kind remains reachable.
- The route contract identifies detail kind and optional category/account target.
- The contract does not add accounting behavior or new report kinds.
