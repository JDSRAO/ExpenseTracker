# Accounting rules

All amounts are exact integer minor units. Currency scale is fixed by an allow-listed ISO 4217
catalog. A journal is accepted only when it has at least two postings, belongs to one workspace, has
valid account classifications, and its reporting-currency debits equal credits.

Each workspace has exactly one reporting currency, INR by default. It may be changed only while the
workspace has no financial records (posted journals or postings, opening balances, transfers, import
commits, refund links, or budgets). A permitted change relabels all accounts, archived included, in
one transaction. Cross-currency FX rules from ADR 0004 are dormant in the MVP and no rate is invented.

Account creation assigns the account type, classification, currency, and any credit-card
relationship. Account type and classification determine how postings affect balances and reports,
so the account type, classification, currency, and credit-card relationship remain immutable after
creation. The account editor permits changing only fields that preserve those invariants, such as
the account name. On edit, account type, classification, and currency are read-only and labeled as
fixed after creation rather than displayed as interactive controls that would lead to a rejected
save.

| Action | Debit | Credit | Income/expense effect |
| --- | --- | --- | --- |
| Income | receiving asset | income category | income |
| Expense | expense category | paying asset or card liability | expense |
| Same-currency transfer | destination asset | source asset | none |
| Transfer fee | fee expense | paying asset | expense |
| Card purchase | expense category | card liability | expense |
| Card repayment | card liability | paying asset | none |
| Card interest/fee | expense category | card liability | expense |
| Opening balance | asset or liability normal side (flipped for a negative signed balance) | opening-equity | none |
| Purchase refund | original cash/liability posting | expense category | negative expense; never income |
| Reconciliation adjustment | selected account and explicitly selected offset account | balanced debit and credit | separate posted adjustment journal; never edits a prior posting |

## Posting sign convention

Asset/expense debit increases the account. Liability/income/equity debit decreases it. Ledger
functions expose normalised signed balances so reports never reimplement classification rules.
Opening-balance amounts use that normalised sign convention: positive values increase an asset or
liability's normal balance, while negative values post to the opposite side. The balancing posting
is always to opening equity; opening balances never affect income or expense.

## Splits, transfers, and exchange

Split category amounts must be positive and sum exactly to the parent amount. A split cannot mix
income and expense categories. Every split (including recurring occurrences) must reference an exact
leaf category; the repository rejects a split that references a parent category with active children,
and archived leaves remain valid only for historical postings. Cross-currency transfers preserve source and destination minor
amounts, require a non-invented rational exchange rate, and post any known rounding difference to a
workspace FX account. A transfer and its fee are one atomic command.

## Corrections and deletion

Posted rows are immutable. Corrections create a complete reversal referencing the original entry,
then a replacement. Archival adds a tombstone to UI state and an operation-log record; it does not
delete ledger history.

## Refund reporting policy

The default category report assigns a refund against the original transaction period. A report can
request the alternative refund-date policy. In either policy, a purchase refund is never counted as
income and cannot exceed the remaining refundable original-currency amount.

## Budgets and cards

Budgets sum only expense-category postings, including splits and refund corrections. A parent
category budget sums its descendant expense leaves; a leaf budget sums only that leaf. Parent totals
are computed from exact leaf postings and never stored. Transfers and card repayments are excluded. Card outstanding and available credit derive from the linked
liability account and never from a copied balance.

Card statements are immutable snapshots. A statement date must match the configured
statement-generation day, clamped to month-end when the day does not exist in that month. Due dates
also clamp to month-end and roll to the next month when the configured due day is on/before the
statement date. Snapshot balances must reconcile exactly: opening liability balance plus included
liability posting net movement (credits minus debits) equals the closing liability balance.

Late-posting policy is append-only: if a liability entry in a prior cycle is posted after a
statement cutoff, that entry is captured in a later statement and marked as late for that later
statement; previously generated snapshots are never edited or replaced.

Budget periods use calendar boundaries: weeks run Monday through Sunday, months use month
boundaries, years use January 1 through December 31, and custom periods preserve inclusive local
dates. Rollover carries only positive unused budget into the next period. Refunds follow the
selected original-period or refund-period policy and never convert a purchase refund into income.

For purchase refunds, the user explicitly selects the actual destination. A refund credited by the
issuer posts to the card liability and may create a negative liability balance after repayment; a
merchant return to bank/cash posts to that selected asset. The destination is never inferred.

## Savings and debt goals

Savings goal allocations are planning metadata, not journal postings or a second balance. Multiple
savings goals may share an asset account. Allocation increases are constrained by a fresh
ledger-derived balance inside the SQLite transaction; later outflows may leave existing allocations
in a shortfall without changing or deleting them. Archiving releases the allocation and creates an
operation-log record without touching posted journals.

Debt goals capture only a starting normalized liability balance and an exact target balance.
Subsequent progress derives from immutable ledger postings. Interest, purchases, fees and repayments
may increase or reduce debt; no goal operation edits or creates a journal.

Savings allocations remain planning metadata. An allocation-only funding event changes
`goal_allocations` and funding history only; it does not create a ledger entry or copied account
balance. Explicit income and transfer funding modes additionally post normal immutable journal
activity and atomically update the allocation and append-only funding event. Charts in the Goals tab
derive savings progress and shared-account capacity from ledger balances and planning allocations;
funding-history bars distinguish real income and transfer journals from allocation-only events.
Shared-account bars show active allocations, unallocated ledger capacity, and derived shortfalls.
The MVP Reports screen does not add workspace-wide goal analytics. Charts do not promise outcomes,
and optional target dates do not create forecasts.
