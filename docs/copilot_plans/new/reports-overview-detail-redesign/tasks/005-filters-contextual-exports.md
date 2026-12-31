**Status:** pending

# 005 - Consolidate filters and contextual exports

[Back to plan](../plan.md)

## Prerequisites

- [002 - Build reports overview](002-build-reports-overview.md)
- [003 - Add report detail route](003-add-report-detail-route.md)

## Goal

Keep filtering consistent across overview/detail and place XLSX/PDF actions only in report detail.

## Files and packages to inspect

- [ReportsScreen.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.tsx)
- [import-export package](../../../../../packages/import-export/src)
- Existing export tests in [ReportsScreen.test.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.test.tsx)

## Outcomes

- Reuse staged filter Apply/Cancel behavior.
- Preserve active period and filter summary in detail.
- Add contextual XLSX/PDF controls to report detail.
- Keep export unavailable for web, empty reports, and unavailable reports.
- Preserve generation, writing, sharing, cancellation, retry, and error behavior.

## Test-first change

Add tests proving export is absent on the overview and present for available detail data, and that cancellation/failure does not alter applied filters or report kind.

Focused test command:

- `pnpm --filter @expense/mobile test -- src/screens/ReportsScreen.test.tsx`

## Verification

- `pnpm --filter @expense/mobile test -- src/screens/ReportsScreen.test.tsx`
- `pnpm --filter @expense/import-export test`
- `pnpm --filter @expense/mobile typecheck`

## Completion criteria

- No separate Export tab or repeated export control is added.
- Apply changes report parameters only after confirmation.
- Export result is accurate for the active report kind, period, and filters.
