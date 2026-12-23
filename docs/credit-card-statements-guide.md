# Credit-card statements and reminders

Credit-card statements are immutable snapshots of the linked liability account.
When a snapshot is generated, it keeps its statement amount, due date, and
minimum payment permanently. If a charge is posted after a statement cutoff, it
appears in a later statement rather than rewriting an earlier one.

## Review statement snapshots

1. Open **Accounts**.
2. Select a credit-card liability account.
3. Choose **View statements and reminders**.
4. Review each snapshot's statement date, statement amount, due date, minimum
   payment, paid-by-due amount, and minimum-payment shortfall.

Each snapshot also shows opening balance plus cycle movement (debits, credits,
and net change) so the statement remains tied to the linked liability ledger.

## Repayment history

The same screen lists posted card repayments for the selected liability account.
Repayments remain part of immutable journal history; the app never edits or
deletes posted repayment entries.

## Reminder status

Reminder state is shown explicitly per device:

- Notifications unavailable on this build/platform.
- Notification permission denied.
- Notification permission not granted yet.
- Notification permission granted, but reminder scheduling still disabled.

If reminder scheduling support is unavailable, the app does **not** claim that a
due-date notification will fire.
