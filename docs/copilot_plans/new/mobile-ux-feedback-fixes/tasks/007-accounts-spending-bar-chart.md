# 007 - Accounts Spending Bar Chart

**Status:** pending

Back to [plan](../plan.md). Prerequisites: none for the data step. The UI step waits for
[006](006-account-actions-menu.md), because both edit `AccountsScreen.tsx`.

## Sequence

1. **Data step (parallel-safe):** add the reporting aggregate and its tests. No screen file is
   touched.
2. **UI step (after 006):** add the chart and legend to the top of `AccountsScreen.tsx`.

## Goal

Show a horizontal bar chart with legend at the top of Accounts, listing expenses per source account
for the selected period.

## Scope

- [reporting/src/index.ts](../../../../../packages/reporting/src/index.ts): add a source-account
  expense aggregate next to `generateAccountActivityReport` (around line 804). Reuse
  `classificationMovements` as the category report does.
- [reports.ts](../../../../../packages/ledger/src/reports.ts): add a report kind only if the
  Accounts chart needs its own report, and keep the kind list in sync with the
  import-export list (`packages/import-export/src/index.ts` around line 1593).
- [reportPresentation.tsx](../../../../../packages/ui/src/reportPresentation.tsx): `ReportBarChart`
  (line 135) is already row-based. Use it as is; no orientation change needed.
- [AccountsScreen.tsx](../../../../../apps/mobile/src/screens/AccountsScreen.tsx): chart placed at
  the top.

## Implementation

- `ACCOUNT_ACTIVITY` is not used because it returns net activity. The new aggregate sums expense
  outflows per source account, excludes income and transfers, and uses reporting-currency amounts
  with exact minor units.
- Record the data source in the task result. Do not compute totals in UI code.
- Legend lists each account with its amount. States: loading, empty ("No expenses in this period"),
  loaded.

## Tests

- `pnpm --filter @expense/reporting test`: per-account expense totals match fixtures; transfers and
  income excluded.
- `pnpm --filter @expense/mobile test`: chart and legend render for loaded and empty states.
- `pnpm test:accounting` (ledger and database tests) if the change touches ledger code. The
  reporting package is not in that script, so run its test command explicitly.

## Completion criteria

- [ ] Chart and legend match ledger totals.
- [ ] Data source documented in the task result.
- [ ] Tests above pass.
