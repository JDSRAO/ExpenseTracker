# Durable local sync queue

**Status:** planned

## Goal and user value
Preserve future sync operations locally across app restarts without enabling network synchronization.

## Scope and exclusions
Include SQLite-backed pending queue, ordering, idempotency, retry/block state, and adapter contract tests. Exclude server/provider, authentication, and network calls.

## Current behavior and architecture
`packages/sync-contracts/src/index.ts` provides operation/queue interfaces and in-memory implementations; database has an append-only operation log. The roadmap marks the future sync boundary stubbed. Wire the durable queue through database, not UI.

## Flow, invariants, and risks
Local writes enqueue stable operations; retries retain IDs/keys; dependencies order before delivery; disabled adapter does no I/O. Failed storage writes remain explicit. Risk: divergence between operation log and pending queue.

## Decisions and acceptance
Keep `DisabledSyncAdapter` default and no networking in domain. Acceptance: queued records survive restart, are idempotent, dependency ordered, and posted ledgers remain immutable.

## Tasks and dependencies
1. `001-sqlite-queue-schema` — independent.
2. `002-queue-adapter-and-invariants` — depends on task 1.

