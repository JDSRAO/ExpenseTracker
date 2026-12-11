# Advanced reports and dashboard

**Status:** planned

## Goal and user value
Expose the repository's typed reports and useful drilldowns through a clear ledger-derived interface.

## Scope and exclusions
Include report selection, custom dates, workspace/account/category/payment filters, reporting currency, original/converted amounts, empty states, monthly/yearly comparisons, and richer dashboard analytics. Exclude new accounting formulas not approved in source docs.

## Current behavior and architecture
`packages/reporting/src/index.ts` contains report generators; mobile `ReportsScreen.tsx` presents limited summaries and static filters. Dashboard uses repository read models. Reuse report contracts and services.

## Flow, invariants, and risks
Choose report/date/filter, inspect summary/detail, drill to source activity, and recover from empty/error states. Ensure filter summary/time are visible and accessible. Risk: UI introducing competing calculations or inconsistent filters.

## Decisions and acceptance
Keep all aggregation in reporting. Acceptance: dashboard/report totals match the same ledger fixtures and every report exposes its filter context and empty state.

## Tasks and dependencies
1. `001-report-coverage-and-parameters` — depends on required source features being available.
2. `002-report-and-dashboard-ui` — depends on task 1.

