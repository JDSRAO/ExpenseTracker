# 002 - Persist goals and extend backup

**Status:** done

Plan: [Savings allocations and debt goals](../plan.md)

## Goal and scope

Add durable SQLite persistence, operation logging, and backup/restore support for goals and allocations.

## Prerequisites and verified files

Depends on [001 - Define goal and progress contracts](001-goal-and-progress-contracts.md). Inspect `packages/database/src/migrations.ts`, `packages/database/src/repository.ts`, `packages/database/src/types.ts`, and `packages/database/src/__tests__/repository.test.ts`.

## Outcomes and invariants

- Append migrations after the current schema version; preserve existing migration history and data.
- Persist stable goal/allocation IDs, workspace/account relationships, timestamps, schema versions, revisions, and operation-log records.
- Commit related multi-row writes atomically; validate allocation constraints against a fresh ledger-derived balance within the transaction boundary.
- Persist no copied account balance; snapshots contain goal baselines and explicit goal/allocation metadata only.
- Extend backup creation, validation, and restore; invalid/cross-workspace data must be rejected before replacement.

## Tests and documentation

Add upgrade, atomic allocation adjustment/archive, workspace/account relationship, operation-log, backup round-trip, malformed snapshot, and failed-restore tests. Run `pnpm --filter @expense/database test`, `pnpm test:accounting`, `pnpm typecheck`, and `pnpm lint`. Update schema, data dictionary, and backup documentation.

## Completion criteria

Goals/allocation metadata round-trip through backup and restore; failed writes/restores preserve prior data and posted journals remain unchanged.

## Executed verification evidence

- `pnpm --filter @expense/database test`: 32 tests passed.
- `pnpm test:accounting`: ledger 24 tests and database 32 tests passed.
- Migration, operation-log, backup/restore, atomic-write, and rollback coverage supports AC-04.
