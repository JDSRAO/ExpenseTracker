# Budget guide

Budgets are workspace-currency planning records. A budget may cover the whole workspace or one
expense category. The app's budget editor offers standalone and child leaves. The repository also
accepts a parent category as a target (see Category scope below), but the app does not offer it.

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

Category scope:

- **Leaf budget** (standalone or child category): counts only postings to that exact leaf.
- **Parent budget:** counts postings to the parent's descendant expense leaves, summed exactly in
  minor units. Postings to a parent are not possible, so the parent total equals the sum of its
  children. A parent budget also covers children added later, and it stops covering a child that is
  reparented away.
- **Who can create a parent budget:** the repository and validator accept a parent expense category
  as a budget target (`packages/database/src/repository.ts` `createBudget`, around lines 783–787;
  `packages/validation/src/records.ts` `assertBudget`, around lines 460–465; both check only existence,
  workspace, and `EXPENSE` type). The mobile budget editor offers leaves only, because its category
  options come from `entryCategoryOptions` in `apps/mobile/src/data/categories.ts`, which excludes
  parents, and `BudgetEditorScreen.tsx` (around lines 410–412) uses those options. So a user cannot
  create a parent budget from the app today.
- **A budgeted leaf can become a parent:** nothing blocks adding a subcategory under a category that
  already has a budget. `assertParentCategory` in `repository.ts` (around lines 593–598) checks only
  hierarchy rules. After the subcategory is added, the leaf budget then covers the new parent's whole
  subtree, which changes its scope without any change to the budget record. Review budgets on a
  category before adding subcategories to it.
- Archived children keep counting toward their parent's historical total.
- Income postings never count toward a budget, including a parent budget.

The default attribution policy assigns a refund to the original purchase period. The refund-date
policy assigns it to the refund's financial date. Rollover adds unused prior-period budget to the
current allocation; negative or exceeded prior-period remaining values add no rollover.

## States

The warning state begins at the configured threshold in basis points. The exceeded state begins
when actual spending is greater than the allocated amount, including rollover. Remaining amounts
may be negative and are displayed as a deficit rather than as a copied balance.
