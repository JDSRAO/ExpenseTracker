# Durable local sync queue

**Status:** completed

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
1. [001 - SQLite sync queue](tasks/001-sqlite-queue-schema.md) — independent; prerequisite task files: none (independent of other planned tasks); any external approval or policy gate remains as stated.
2. [002 - Durable queue adapter](tasks/002-queue-adapter-and-invariants.md) — depends on [001 - SQLite sync queue](tasks/001-sqlite-queue-schema.md); prerequisite task files: [001 - SQLite sync queue](tasks/001-sqlite-queue-schema.md).


3. [003 - Complete and archive plan](tasks/003-complete-and-archive-plan.md) — final status audit and archive gate; depends on [001 - SQLite sync queue](tasks/001-sqlite-queue-schema.md) and [002 - Durable queue adapter](tasks/002-queue-adapter-and-invariants.md).

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Queued records survive restart, are idempotent and dependency ordered, and posted ledgers remain immutable. | [001 - SQLite sync queue](tasks/001-sqlite-queue-schema.md); [002 - Durable queue adapter](tasks/002-queue-adapter-and-invariants.md) | Verification sections: [001 - SQLite sync queue verification](tasks/001-sqlite-queue-schema.md#verification-and-docs); [002 - Durable queue adapter verification](tasks/002-queue-adapter-and-invariants.md#verification-and-docs). |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Acceptance criteria map to task files and their verification steps.
- [x] Task links resolve, dependencies agree, and the task graph is acyclic.
- [x] Risks and recovery concerns are visible; unresolved decisions remain explicit.
