# Provider adapter and atomic apply

**Status:** pending

**Plan:** [Cloud synchronization](../plan.md)

## Goal and scope
Implement selected remote adapter and atomically apply pulled operations.

## Dependencies and files to inspect
Depends on `001-sync-provider-protocol-decision`, durable local queue, and conflict-state contract. Inspect package boundaries and approved security controls.

**Prerequisite task files:** [001 - Sync provider decision](001-sync-provider-protocol-decision.md); [002 - Durable queue adapter](../../durable-local-sync-queue/tasks/002-queue-adapter-and-invariants.md); [001 - Conflict state contract](../../conflict-resolution-ux/tasks/001-conflict-state-contract.md).

## Outcomes and invariants
Use stable IDs/keys, ordered dependency batches, cursor resume, typed failures, transactional apply, and correction-only semantics for posted ledger records. No networking in domain.

## Verification and docs
Test duplicates, retries, missing dependencies, schema mismatch, conflict and offline recovery
against a deterministic fake server. Run `pnpm --filter @expense/sync-contracts test`,
`pnpm --filter @expense/database test`, `pnpm typecheck`, `pnpm lint`, and `pnpm build`.

## Completion criteria
Provider integration is opt-in, resumable, observable, and cannot overwrite immutable accounting entries.

