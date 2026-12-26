# Budget guide

Budgets are workspace-currency planning records. A budget may cover the whole workspace or one
active expense category.

## Names

Budget names must be unique among active budgets in a workspace. Comparison ignores letter case and
surrounding spaces, so "Groceries" and " groceries " conflict. Archived budgets do not block a name.
Editing a budget to keep its own name is allowed.

## Periods

- Monthly budgets use calendar month boundaries.
- Weekly budgets use Monday through Sunday boundaries.
- Yearly budgets use January 1 through December 31.
- Custom budgets preserve their selected inclusive start and end dates.

## Calculations

Actual spending is derived only from posted debit postings to expense-category accounts. Split
allocations are included, purchase refunds reduce actual spending according to the selected refund
policy, transfers and card repayments are excluded, and card fees/interests remain expense postings
when allocated to an expense category.

The default attribution policy assigns a refund to the original purchase period. The refund-date
policy assigns it to the refund's financial date. Rollover adds unused prior-period budget to the
current allocation; negative or exceeded prior-period remaining values add no rollover.

## States

The warning state begins at the configured threshold in basis points. The exceeded state begins
when actual spending is greater than the allocated amount, including rollover. Remaining amounts
may be negative and are displayed as a deficit rather than as a copied balance.
