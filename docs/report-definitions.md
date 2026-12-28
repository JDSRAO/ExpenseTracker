# Report definitions

Report parameters are JSON-serializable and include workspace, inclusive local start/end dates,
account/category/payment-mode-ID filters, reporting currency, and refund attribution policy. Results
include original and converted amounts, generation timestamp, filter summary, and an explicit
empty flag.

| Report | Formula |
| --- | --- |
| Income | sum of posted income-category credits in the range |
| Expenses | sum of posted expense-category debits less configured refunds |
| Cash flow | income minus expenses; transfers, repayments, openings excluded |
| Account balance | classified opening balance plus postings through `asOf`, signed normally |
| Category | split allocations grouped by exact leaf category, respecting refund policy; each top-level row is a parent's exact sum of its descendant leaves with the leaves in `childRows`, and standalone leaves are their own rows |
| Payment mode | transaction original amount grouped by transaction payment mode |
| Budget vs actual | exact budget amount versus eligible expense postings |
| Card outstanding | normal positive liability derived from linked ledger account |
| Net worth | assets minus liabilities |
| Currency exposure | unconverted asset/liability balances grouped by currency |
| Account activity | ordered selected-account postings with ledger-derived activity amounts |
| Source-account expenses | expense outflows per source account in the reporting currency; income and transfers excluded. Shown on the Accounts screen for the current month |
| Income | posted income-category credits in the selected period |
| Monthly comparison | ledger-derived income and expense movement grouped by local month |
| Yearly comparison | ledger-derived income and expense movement grouped by local year |

Every report accepts the same serializable filter set: workspace ID, local custom or all-time
date range, reporting currency, account IDs, category IDs, payment-mode IDs, and transaction types
when applicable. Results expose their effective parameters, generation timestamp, filter summary,
original and converted amounts, source entry IDs, and an explicit empty flag.

### Parent category roll-up

Category hierarchy is applied in `@expense/reporting` and `@expense/ledger`; mobile code does not
sum categories. Postings remain on exact leaf categories, and ledger postings are never rewritten.

- **Category report rows:** a parent row's amount is the exact minor-unit sum of its descendant
  leaf postings in the same reporting currency. Each descendant leaf appears in the parent row's
  `childRows`, so leaf detail stays available. A standalone leaf (no parent, no children) is its own
  top-level row with no `childRows`. Only top-level rows feed the category summary and composition,
  so a parent is never counted twice.
- **Category filter:** a parent ID in `categoryIds` selects the parent and every descendant leaf. A
  leaf ID selects only that leaf. Archived children still belong to their parent, because archived
  leaves keep their historical postings.
- **Refund attribution:** the roll-up keeps the selected refund policy. A refund that reduces a
  child leaf reduces the parent by the same exact amount, and refunds are never income.
- Budget vs actual rows use the same parent scope as budgets (see [budget guide](budget-guide.md)).

## Presentation contracts

The core report-chart set is fixed to **Cash flow**, **Category**, and **Budget vs. actual**. These
chart kinds use `@expense/reporting` output only: serializable parameters, exact rows, summary
values, generation timestamp, filter summary, and empty state. Mobile presentation must not derive
money, currency conversion, account classification, or budget values.

All later chart kinds remain existing `ReportKind` values. The chart input contract is reusable by
future export and presentation adapters, and switching workspaces resets staged/applied report
filters to the default period and refreshes report data for the active workspace.

The shared UI package provides a chart summary contract, SVG bar-chart foundation, exact-value
table fallback, currency context, signed-value cues, and readable loading/empty/requires-data/error
descriptions. Report values and currency text come from the reporting service and existing money
formatting adapters; React Native does not derive money, exchange rates, account classifications,
or budget values.

Presentation invariants are intentionally non-calculating:

- Category composition ratios and budget utilization are reporting-owned basis-point values; their
  exact legend values remain reporting-currency minor-unit results. A capped budget bar never
  changes the exact actual, allocated, or remaining amounts.
- The Accounts spending chart (source-account expenses) shows only accounts with a positive amount,
  largest first. Zero and negative rows, such as a full refund, are omitted from the chart and
  legend; the rows remain in the report envelope.
- Reporting owns category composition, account sections, and budget bars; the SQLite repository
  hands those presentation contracts to the mobile report view without recalculating them.
- Chart accessibility summaries include the chart title, currency, effective filters, exact values,
  and presentation state. Status text is independent of color.
- Narrow screens and enlarged text use wrapping report controls and an exact-value table fallback;
  chart colors use the active light/dark theme and are not the sole status cue.
- A chart is rendered only when the report is available and has report rows. Empty, loading,
  unavailable, and error states remain text-only and do not render invented zero values.
- Category composition is rendered only when at least two positive category rows exist. Negative
  and zero values are excluded from slices, and exact report values remain visible.
- The Category spending chart is a donut rendered at the top of the section. Each legend row shows
  the reporting-owned exact amount and the reporting-owned basis-point percentage formatted to one
  decimal place; the percentage is display formatting only, and rounded percentages may not sum to
  exactly 100.0%.

The Reports screen leads with quick categories for cash flow, category spending, budget vs. actual,
account balances, and card outstanding. It also keeps less common report kinds in a More reports
section. Date, account, category, payment-mode, and refund-policy filters are staged in an explicit
filter sheet and applied together. The Reports and Budgets screens consume the same reporting
service and do not calculate money in mobile code.

**View local summary** is an exact row-by-row disclosure for advanced report kinds. It reads the
selected local report envelope and does not recalculate, infer, or export values. The **Close
summary** action hides the disclosure. Core cash-flow, category, budget, and account reports keep
exact values in the chart frame and do not require a separate summary disclosure.

CSV, XLSX, and PDF export are implemented in the MVP. All builders consume the same report contract.
The approved workbook, PDF, money, filter, limit, platform, and failure contracts are in
[XLSX and PDF export formats](export-formats.md).

## Report export guide

- Open **Reports**, choose a report kind and filters, then use **Export XLSX** or **Export PDF**.
  Exports are available only on Android and iOS.
- XLSX preserves report metadata, exact minor-unit values, currency/scale columns, and exact
  decimal display text. PDF uses an embedded Unicode font and a fixed A4 landscape layout.
- Empty reports are exported explicitly as `No report data for the selected filters.`; they do not
  add invented zero rows or totals.
- Refund attribution uses the report's **Original date** or **Refund date** selection. This choice
  is included in report metadata and export metadata.
- Exported files are written to temporary app cache storage and opened in the native share sheet.
  Cancelling sharing does not mark the export as successful. It does not upload report data.
- Large reports are not sampled or truncated. A narrow-date/filter retry is required when the
  10,000-row, 50,000-source-ID, 200-character key/label, or 25 MiB limit is exceeded.
- If export generation, storage, or sharing fails, the screen shows a typed next action:
  regenerate an invalid report, narrow filters, check storage, retry sharing, or retry after app
  resources are available.
