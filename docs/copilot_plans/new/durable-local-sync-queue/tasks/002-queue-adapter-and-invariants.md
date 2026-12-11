# Durable queue adapter

**Status:** pending

## Goal and scope
Implement the `PendingSyncQueue` contract using SQLite and validate disabled-adapter behavior.

## Dependencies and files to inspect
Depends on `001-sqlite-queue-schema`. Inspect sync adapter/queue tests and database repository APIs.

## Outcomes and invariants
Implement enqueue/peek/acknowledge/retry/block; maintain stable IDs and dependency order; errors must be explicit. Disabled push must not remove pending data or make a network request.

## Verification and docs
Test duplicate enqueue, restart, retry counts, blocked operations, ordering, and no-network behavior. Run `pnpm --filter @expense/sync-contracts test`, `pnpm --filter @expense/database test`, `pnpm typecheck`, and `pnpm lint`. Update sync protocol docs.

## Completion criteria
All queue contract behaviors are deterministic and persistent; no cloud control is exposed in mobile.

