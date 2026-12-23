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
| Category | split allocations grouped by category, respecting refund policy |
| Payment mode | transaction original amount grouped by transaction payment mode |
| Budget vs actual | exact budget amount versus eligible expense postings |
| Card outstanding | normal positive liability derived from linked ledger account |
| Net worth | assets minus liabilities |
| Currency exposure | unconverted asset/liability balances grouped by currency |
| Account activity | ordered selected-account postings with ledger-derived activity amounts |
| Income | posted income-category credits in the selected period |
| Monthly comparison | ledger-derived income and expense movement grouped by local month |
| Yearly comparison | ledger-derived income and expense movement grouped by local year |

Every report accepts the same serializable filter set: workspace ID, local custom or all-time
date range, reporting currency, account IDs, category IDs, payment-mode IDs, and transaction types
when applicable. Results expose their effective parameters, generation timestamp, filter summary,
original and converted amounts, source entry IDs, and an explicit empty flag.

The Reports screen exposes date, account, category, payment-mode, and report-kind filters. The
dashboard and report screen consume the same reporting service and do not calculate money in mobile
code.

CSV is implemented in the MVP. XLSX and PDF builders consume the same report contract in Phase 2.
