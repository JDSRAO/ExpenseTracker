# Report and dashboard UI

**Status:** pending

## Goal and scope
Expose report parameters, details, and richer dashboard information in mobile.

## Dependencies and files to inspect
Depends on `001-report-coverage-and-parameters`; data-specific sections depend on the corresponding feature plan. Inspect `ReportsScreen.tsx`, `DashboardScreen.tsx`, workspace header, and repository read models.

## Outcomes and invariants
Add date/filter selectors, report detail/drilldown, summary labels, loading/empty/error states, accessible charts/tables, and currency context. No UI financial calculations.

## Verification and docs
Add mobile tests comparing displayed service results and filters. Run `pnpm --filter @expense/mobile test`, `pnpm --filter @expense/reporting test`, `pnpm typecheck`, and `pnpm lint`. Update report usage docs.

## Completion criteria
Users can select and inspect supported reports, and dashboard/report values are sourced from the same service.

