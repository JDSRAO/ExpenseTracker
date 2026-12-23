**Status:** pending

# 005 - Restyle Transaction Lists

[Back to plan](../plan.md)

## Prerequisites

- [002 - Audit affected surfaces](002-audit-affected-surfaces.md)
- [003 - Add shared UI primitives](003-add-shared-ui-primitives.md)

## Goal

Make transactions feel like a premium, scanable ledger rather than a list of repeated cards.

## Files and packages to inspect

- [TransactionsScreen.tsx](../../../../../apps/mobile/src/screens/TransactionsScreen.tsx)
- [TransactionRow.tsx](../../../../../apps/mobile/src/components/TransactionRow.tsx)
- [TransactionDetailScreen.tsx](../../../../../apps/mobile/src/screens/TransactionDetailScreen.tsx)

## Outcomes

- Add clear date/period grouping.
- Use separators and compact record rows instead of one card per transaction.
- Preserve search, sort, filters, detail navigation, empty/error, and floating add behavior.
- Keep amount signs, currency context, category, account, and direction clear.
- Ensure narrow text and text-scaling do not clip or reorder primary information.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- Records scan as one coherent ledger.
- No account, amount, category, or action meaning is lost.
- Existing transaction detail navigation remains unchanged.
