# Cloud synchronization

**Status:** planned

## Goal and user value
Synchronize local workspaces across devices while preserving offline-first behavior and accounting history.

## Scope and exclusions
Include provider/protocol decision, server adapter, bootstrap, operation push/pull, retry, and atomic application. Exclude shared-workspace collaboration.

## Current behavior and architecture
`packages/sync-contracts` defines `SyncAdapter`, disabled and in-memory adapters; docs specify an operation-level server-authoritative protocol. There is no live backend in the MVP.

## Flow, invariants, and risks
Bootstrap, queue local changes, push in dependency order, pull by cursor, apply atomically, and surface conflicts. Keep local work usable when offline. Risk: duplicate operations, ordering, incompatible schema, or financial overwrite.

## Decisions and acceptance
Server/provider/hosting and rollout require approval. Posted finance data is never timestamp-overwritten; use correction operations. Acceptance: sync is idempotent, resumable, and tested against retries/conflicts.

## Tasks and dependencies
1. [001 - Sync provider decision](tasks/001-sync-provider-protocol-decision.md) — prerequisite; prerequisite task files: none (independent of other planned tasks); any external approval or policy gate remains as stated.
2. [002 - Provider adapter and atomic apply](tasks/002-provider-adapter-and-atomic-apply.md) — depends on decision, durable local queue, and conflict-state contract; prerequisite task files: [001 - Sync provider decision](tasks/001-sync-provider-protocol-decision.md), [002 - Durable queue adapter](../durable-local-sync-queue/tasks/002-queue-adapter-and-invariants.md), [001 - Conflict state contract](../conflict-resolution-ux/tasks/001-conflict-state-contract.md).


3. [003 - Complete and archive plan](tasks/003-complete-and-archive-plan.md) — final status audit and archive gate; depends on [001 - Sync provider decision](tasks/001-sync-provider-protocol-decision.md) and [002 - Provider adapter and atomic apply](tasks/002-provider-adapter-and-atomic-apply.md).

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Sync is idempotent, resumable, and tested against retries/conflicts. | [001 - Sync provider decision](tasks/001-sync-provider-protocol-decision.md); [002 - Provider adapter and atomic apply](tasks/002-provider-adapter-and-atomic-apply.md) | Verification sections: [001 - Sync provider decision verification](tasks/001-sync-provider-protocol-decision.md#verification-and-docs); [002 - Provider adapter and atomic apply verification](tasks/002-provider-adapter-and-atomic-apply.md#verification-and-docs). |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Acceptance criteria map to task files and their verification steps.
- [x] Task links resolve, dependencies agree, and the task graph is acyclic.
- [x] Risks and recovery concerns are visible; unresolved decisions remain explicit.
