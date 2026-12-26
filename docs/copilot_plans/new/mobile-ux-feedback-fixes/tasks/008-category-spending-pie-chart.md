# 008 - Category Spending Pie Chart

**Status:** pending

Back to [plan](../plan.md). Prerequisites: none.

## Goal

Replace the bar chart in the Reports Category section with the existing donut chart, shown at the
top with a legend. Only one chart is rendered in that section.

## Scope

- [ReportsScreen.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.tsx): "Category spending"
  option (around line 716) and chart use (around lines 796–811). Replace the `ReportBarChart` with
  `ReportDonutChart`.
- [reportPresentation.tsx](../../../../../packages/ui/src/reportPresentation.tsx):
  `ReportDonutChart` (line 468). Add a pie mode only if the donut cannot be configured to look like
  a pie.

## Implementation

- Use the existing `CATEGORY` report output. Do not compute percentages in UI code beyond display
  formatting; use the ledger-provided totals.
- Legend lists each category with amount and percentage. States: loading, empty, loaded.

## Tests

- `pnpm --filter @expense/mobile test`: chart and legend render for loaded and empty states.
- `pnpm --filter @expense/ledger test` only if the report contract changes.

## Completion criteria

- [ ] Pie and legend appear at the top of the Category section.
- [ ] `pnpm --filter @expense/mobile test` passes.
