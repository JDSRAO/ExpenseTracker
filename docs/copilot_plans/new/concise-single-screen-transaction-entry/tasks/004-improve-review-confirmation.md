# 004 - Improve review confirmation

**Status:** pending

[Back to plan](../plan.md)

## Prerequisites

- [003 - Consolidate entry layout](003-consolidate-entry-layout.md)

## Goal

Preserve a clear final review and improve the summarized financial effect without changing ledger
behavior.

## Scope

- Keep review or confirmation after the single entry form.
- Summarize amount, currency, type, category/split, account/card relationship, date, optional
  merchant/note, and receipts.
- Use plain consequences such as amount leaving or entering an account.
- Keep Confirm and post as the only posting action.
- Preserve submission guard, retry, and transaction-detail navigation behavior.

## Invariants

- Review is unreachable with invalid type-specific details.
- Editing returns to the exact current draft.
- Posting remains disabled while saving.
- Repeated confirmation invokes the repository once.
- Submission failure remains on review with an actionable error and safe retry.
- No UI code computes or duplicates ledger postings or balances.

## Tests

Add focused assertions to `FastEntryScreen.test.tsx` for:

- Review summary for expense, income, transfer, card purchase, and card repayment.
- Edit draft preservation.
- Submission failure and retry.
- Duplicate confirmation protection.
- Successful navigation after save.

Run:

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test:accounting`

## Completion criteria

- Review is concise and complete for every supported type.
- Existing posting and retry safeguards remain intact.
- Exact validation and repository posting behavior are unchanged.
