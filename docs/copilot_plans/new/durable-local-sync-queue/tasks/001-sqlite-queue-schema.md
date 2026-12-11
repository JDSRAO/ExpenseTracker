# SQLite sync queue

**Status:** pending

**Plan:** [Durable local sync queue](../plan.md)

## Goal and scope
Persist pending operation and retry metadata through additive SQLite migration(s).

## Dependencies and files to inspect
No feature-plan dependency. Inspect `packages/sync-contracts/src/index.ts`, `packages/database/src/migrations.ts`, repository operation-log methods, and schema guide.

**Prerequisite task files:** None (independent of other planned tasks); any external approval or policy gate remains as stated above.

## Outcomes and invariants
Store stable operation/idempotency/client/entity IDs, schema/revision/dependencies, retry/block state, and timestamps. Enforce workspace scope, uniqueness, append-only financial history, and dependency references where appropriate.

## Verification and docs
Add migration-upgrade, enqueue/reopen, ordering, and idempotency tests. Run `pnpm --filter @expense/database test`, `pnpm --filter @expense/sync-contracts test`, `pnpm typecheck`, and `pnpm lint`. Update schema/data dictionary.

## Completion criteria
Migration is additive and existing operation history remains intact; pending metadata survives repository recreation.

