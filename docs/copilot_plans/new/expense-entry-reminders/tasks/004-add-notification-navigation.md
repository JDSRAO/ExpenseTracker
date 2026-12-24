# 004 - Add notification navigation

**Status:** pending

[Back to plan](../plan.md)

## Dependencies

- [001 - Define reminder contract](001-define-reminder-contract.md)
- [002 - Implement notification scheduling](002-implement-notification-scheduling.md)

## Goal

Route expense reminder notification taps into existing empty expense Fast Entry.

## Scope

Inspect the Fast Entry route and navigation container. Add notification-response handling that
opens `FastEntry` with expense mode preselected and no transaction draft or accounting values.

The notification copy should identify the action without implying a transaction was recorded:

- Title: Add today’s expenses
- Body: Record purchases and payments while they are fresh.

Repeated taps must not create or duplicate data.

## Outcomes and invariants

- Existing Fast Entry validation, save, and cancellation behavior remains unchanged.
- Notification tap does not infer category, account, amount, date, or payment mode.
- No ledger or database operation occurs until normal expense entry is submitted.

## Verification and docs

Exact commands:

- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/mobile typecheck`

## Completion criteria

- Notification tap navigation test passes.
- Repeated response handling opens entry without creating a transaction.
- Android/iOS navigation behavior is verified manually.
