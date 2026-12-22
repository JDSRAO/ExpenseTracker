# 002 - Add repeat action and Fast Entry handoff

**Status:** pending

Plan: [Repeat past transactions](../plan.md)

## Goal and scope

Expose the repeat action on eligible transaction details and hand the validated draft to Fast Entry.

## Prerequisites and verified files

Depends on [001 - Define repeat-draft contract](001-repeat-draft-contract.md). Inspect `apps/mobile/src/screens/TransactionDetailScreen.tsx`, `apps/mobile/src/screens/FastEntryScreen.tsx`, `apps/mobile/src/navigation/types.ts`, and their tests.

## Outcomes and invariants

- Label the action as creating a new transaction; never edit or reverse the source.
- Require a normal user review and save; cancel leaves both records unchanged.
- Hide or explain ineligible actions and make stale selections replaceable.
- Preserve accessible labels, validation, loading, and explicit persistence errors.

## Tests and documentation

Add mobile tests for action visibility, prefilled values, edited values, cancellation, stale selections, successful new save, and save failure. Run `pnpm --filter @expense/mobile test`, `pnpm typecheck`, and `pnpm lint`.

## Completion criteria

The flow saves only through the existing repository command and all focused mobile tests pass.
