# P0-002: Transaction screen copy

**Status:** pending

**Plan:** [Full plain-language pass](../plan.md)

## Goal and scope

Replace transaction type enum codes and ISO datetime strings on transaction-related screens with plain language.

## File references and current copy

| Screen | Line(s) | Current copy | Plain copy |
|---|---|---|---|
| TransactionsScreen.tsx | ~45 | "Type: EXPENSE" | "Type: Expense" |
| TransactionsScreen.tsx | ~112 | "Date: 2024-01-15T08:30:00Z" | "Date: Jan 15, 2024" |
| TransactionsScreen.tsx | ~238 | "Type: INCOME" | "Type: Income" |
| TransactionDetailScreen.tsx | ~67 | "Posting ID: posting_77" | "Entry details" |
| TransactionDetailScreen.tsx | ~92 | "Journal ID: jr_3321" | "Transaction details" |

## Outcomes and invariants

- No transaction posting or ledger logic is changed.
- Date format changes from ISO 8601 to plain-date-only format; time may be shown per screen context.
- Internal IDs (posting_id, journal_id) are hidden from users.

## Verification and docs

- Run `pnpm --filter @expense/mobile test -- --grep "TransactionsScreen"` — all tests pass.
- Run `pnpm --filter @expense/mobile test -- --grep "TransactionDetailScreen"` — all tests pass.
- Run `pnpm typecheck` and `pnpm lint` — no new errors.
- Visually confirm on the running app that type codes show as "Expense"/"Income" and dates are in readable format.
- Update test assertions containing old copy to reference new plain copy.

## Completion criteria

- All transaction screen copy replacements are in place.
- No test failures introduced by the copy changes.
- Plan task marked `done`.