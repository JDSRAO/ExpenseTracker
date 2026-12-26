# Account reconciliation guide

Reconciliation compares an account's posted ledger balance through a statement
date with the balance shown on that statement. It works from the local database
and is available offline; it does not connect to a bank or import a statement.

This reconciliation snapshot is distinct from a credit-card statement snapshot.
Credit-card statement snapshots are immutable cycle records and are reviewed in
**Accounts → View statements and reminders**. Reconciliation snapshots record
manual account statement comparisons and their matched-entry reviews.

## Review a statement

1. Open **Accounts**, tap the **Account actions** button (•••) on the account row,
   choose **Reconcile account**, and enter the statement date
   and signed balance in the account's currency.
2. Review the statement and ledger balances. The ledger balance is derived from
   immutable journal postings through the selected date.
3. Review each posted account activity row. Mark only the entries you checked
   against the statement as matched; unmatched entries remain visible in the
   saved review.
4. Save the snapshot. An exact balance match can be completed after every
   listed activity item is marked matched. A mismatch is saved as open for later
   review. Failed saves keep the entered values so they can be retried.

The difference is **statement balance minus ledger balance**, using the
account's normal signed-balance convention. A positive difference means the
statement's normal balance is higher than the ledger balance. A negative
difference means it is lower. This describes the comparison; it does not imply
that a bank transaction is missing or that an adjustment is appropriate.

## Adjustments and history

An adjustment is optional. After explicit confirmation, the app can post a
separate balanced journal to the account and a selected same-currency offset
account. This does not edit existing entries or rewrite an earlier
reconciliation snapshot. Review the new activity and save a new snapshot after
an adjustment. If posting succeeds but a later screen refresh fails, return to
Accounts and reopen reconciliation to inspect the updated local activity before
retrying; the adjustment request is idempotent.

Saved snapshots can be reviewed offline. Completing a snapshot requires a zero
difference. Reopening changes only its status; the recorded statement balance,
ledger balance, difference, and matched-entry list remain preserved. No
reconciliation action deletes or mutates a posted journal.
