**Status:** pending

# 005 - Apply Foundation to Entry and Goals

[Back to plan](../plan.md)

## Prerequisites

- [002 - Add shared state primitives](002-add-shared-state-primitives.md)

## Goal

Make transaction-entry and goal mutations clearly communicate busy, failure, success, and
partial-success states.

## Files and packages to inspect

- [FastEntryScreen.tsx](../../../../../apps/mobile/src/screens/FastEntryScreen.tsx)
- [FastEntryScreen.test.tsx](../../../../../apps/mobile/src/screens/FastEntryScreen.test.tsx)
- [GoalsScreen.tsx](../../../../../apps/mobile/src/screens/GoalsScreen.tsx)
- [GoalsScreen.test.tsx](../../../../../apps/mobile/src/screens/GoalsScreen.test.tsx)
- [toast.tsx](../../../../../packages/ui/src/toast.tsx)

## Outcomes

- Preserve values and stage progress while options or data are loading.
- Prevent duplicate submissions while a mutation is in progress.
- Clearly distinguish validation failure, repository failure, and success.
- Surface partial attachment or other partial-success outcomes accurately.
- Use concise success copy rather than success celebration.

## Test-first

Update Fast Entry and Goals tests to cover saving, duplicate-submit prevention, failure, success,
partial success, dirty draft, and accessible busy state.

Before implementation, run:

- `pnpm --filter @expense/mobile test -- src/screens/FastEntryScreen.test.tsx src/screens/GoalsScreen.test.tsx`

## Verification

- `pnpm --filter @expense/mobile test -- src/screens/FastEntryScreen.test.tsx src/screens/GoalsScreen.test.tsx`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`
- `pnpm test:accounting` only if ledger, database, or goal behavior is touched

## Completion criteria

- Success is shown only after the mutation completes.
- Partial success names completed and failed parts.
- Existing transaction and goal behavior remain unchanged.
