**Status:** pending

# 001 - Define Report Hierarchy

[Back to plan](../plan.md)

## Goal

Define the quick-report set, advanced-report path, filter summary, and selected-output hierarchy.

## Prerequisites

None.

## Files and packages to inspect

- [ReportsScreen.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.tsx)
- [ReportsScreen.test.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.test.tsx)
- [reporting package](../../../../../packages/reporting/src/index.ts)
- [accounting-rules.md](../../../../../docs/accounting-rules.md)

## Outcomes

- Confirm the quick report and More report classifications.
- Define active period/filter summary copy.
- Identify every filter that remains in the sheet.
- Define report selection and loading behavior.
- Preserve report-kind and refund-policy contracts.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/reporting test`

## Completion criteria

- Every existing report kind remains reachable.
- The landing hierarchy has a clear primary task.
- No report calculation moves into React Native.
