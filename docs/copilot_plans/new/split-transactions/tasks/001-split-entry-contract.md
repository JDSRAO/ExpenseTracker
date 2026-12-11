# Split entry contract

**Status:** pending

**Plan:** [Split transactions](../plan.md)

## Goal and scope
Connect multi-category allocations to existing ledger builders and durable transaction records.

## Dependencies and files to inspect
No separate plan dependency; build on current entry. Inspect `packages/ledger/src/builders.ts`, `packages/domain/src/models.ts`, database posting methods, and `apps/mobile/src/data/sqliteRepository.ts`.

**Prerequisite task files:** None (independent of other planned tasks); any external approval or policy gate remains as stated above.

## Outcomes and invariants
Represent each split with stable ID/category/type/exact amount; validate parent total and category compatibility before the write. Persist transaction, splits, journal, and operation-log records atomically.

## Verification and docs
Add ledger/database tests for exact totals and rollback. Run `pnpm test:accounting`, `pnpm --filter @expense/database test`, `pnpm typecheck`, and `pnpm lint`. Update split/report definitions.

## Completion criteria
Repository accepts valid split transactions as one idempotent operation and rejects invalid totals without partial writes.

