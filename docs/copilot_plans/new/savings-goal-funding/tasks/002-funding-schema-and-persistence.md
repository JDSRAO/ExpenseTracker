# 002 - Add funding schema and persistence

**Status:** pending

**Plan:** [Savings Goal Funding](../plan.md)

**Prerequisites:** [001 - Define funding contracts](001-funding-contracts.md)

## Goal

Add additive SQLite persistence for append-only funding history, compound operation idempotency,
and migration 15.

## Scope

Inspect [migrations](../../../../../packages/database/src/migrations.ts), [database types](../../../../../packages/database/src/types.ts),
and [database repository tests](../../../../../packages/database/src/__tests__/repository.test.ts).

Add a numbered migration after the current schema 14. It must create funding event storage and
indexes for workspace, goal, transaction, account, and idempotency lookup.

The funding event table must not store a mutable funded balance. The existing `goal_allocations`
row remains the current planning allocation.

## Persistence invariants

- Event IDs and operation keys are globally stable and unique.
- Workspace, goal, account, transaction, and batch links are valid.
- Event amount/currency/scale match the goal account.
- Linked transactions and journal batches exist when referenced.
- Correction events reference the original funding event or transaction.
- Archive state is append-only presentation metadata, not ledger mutation.
- Existing schema 14 databases upgrade additively.

## Test-first step

Add repository fixture tests for migration upgrade, event persistence, idempotency, conflicting
retry payload, and broken reference rejection.

Run before implementation:

```powershell
pnpm --filter @expense/database test
```

The new tests must fail because migration 15 and funding persistence do not exist.

## Verification

- `pnpm --filter @expense/database test`
- `pnpm test:accounting`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- Migration 15 upgrades a fixture at schema 14.
- Funding events survive repository recreation.
- Duplicate keys return or reject deterministically.
- Broken goal/account/transaction links are rejected.

