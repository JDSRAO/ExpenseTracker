**Status:** pending

# 004 - Simplify Report Output and Export

[Back to plan](../plan.md)

## Dependencies

- [001 - Define report hierarchy](001-define-report-hierarchy.md)
- [002 - Recompose report hub](002-recompose-report-hub.md)

## Goal

Make selected-report output primary and export secondary without changing export behavior.

## Files and packages to inspect

- [ReportsScreen.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.tsx)
- [ReportsScreen.test.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.test.tsx)
- [import-export package](../../../../../packages/import-export/src/index.ts)

## Outcomes

- Show one selected report title and primary summary.
- Keep expanded local summary as a disclosure, not a permanent card stack.
- Preserve XLSX/PDF generation, web-unavailable messaging, cancellation, and retry.
- Hide or explain export actions when report data is unavailable.
- Preserve no-data and repository-error states.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm test:accounting`

## Completion criteria

- One report summary leads after a report is selected.
- Export behavior remains unchanged and testable.
- No unavailable report creates a misleading export-ready state.
