**Status:** pending

# 005 - Transaction and Toast Feedback

[Back to plan](../plan.md)

## Prerequisites

- [001 - Shared motion foundation](001-shared-motion-foundation.md)

## Goal

Improve continuity for transaction filtering and shared success feedback without creating list-wide
or repeated decoration.

## Files and packages to inspect

- [TransactionsScreen.tsx](../../../../../apps/mobile/src/screens/TransactionsScreen.tsx)
- [TransactionsScreen.test.tsx](../../../../../apps/mobile/src/screens/TransactionsScreen.test.tsx)
- [TransactionRow.tsx](../../../../../apps/mobile/src/components/TransactionRow.tsx)
- [toast.tsx](../../../../../packages/ui/src/toast.tsx)

## Outcomes

- Cross-fade affected or newly rendered transaction rows after search/filter changes.
- Do not animate every row during scrolling or apply a full-list stagger.
- Give the toast a short slide/fade entrance and faster exit.
- Preserve the existing 4-second toast lifecycle and accessible alert/live behavior.
- Do not animate exact transaction amounts.

## Test-first

Update transaction and toast/component tests to verify filter state, toast dismissal, live region,
and reduced-motion behavior.

Before implementation, run:

- `pnpm --filter @expense/mobile test -- src/screens/TransactionsScreen.test.tsx`
- `pnpm --filter @expense/ui test`

## Verification

- `pnpm --filter @expense/mobile test -- src/screens/TransactionsScreen.test.tsx`
- `pnpm --filter @expense/ui test`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/ui typecheck`
- `pnpm lint`

## Completion criteria

- Search/filter transitions remain interruption-safe.
- No full-list entrance or scroll-triggered animation exists.
- Toast feedback remains legible and dismissible.
