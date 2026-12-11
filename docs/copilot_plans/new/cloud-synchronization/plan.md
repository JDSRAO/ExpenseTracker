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
1. `001-sync-provider-protocol-decision` — prerequisite.
2. `002-provider-adapter-and-atomic-apply` — depends on decision, durable local queue, and conflict contract.

