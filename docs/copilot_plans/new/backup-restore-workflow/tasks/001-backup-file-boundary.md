# Backup file boundary

**Status:** pending

**Plan:** [Local backup and restore workflow](../plan.md)

## Goal and scope
Verify and complete the bridge from repository snapshots to local files.

## Dependencies and files to inspect
No feature-plan dependency; coordinate entity migrations with other plans. Inspect `packages/database/src/repository.ts`, `packages/database/src/types.ts`, backup validation, and `packages/import-export`.

**Prerequisite task files:** None (independent of other planned tasks); any external approval or policy gate remains as stated above.

## Outcomes and invariants
Serialize current schema version, all durable collections and operation log; validate checksum, schema compatibility, relationships, and journal balance in staging before replacement. Surface typed errors and preserve the live store on any failure.

## Verification and docs
Add tests for round-trip, malformed data, incompatible schema, tampering and rollback. Run `pnpm --filter @expense/database test`, `pnpm --filter @expense/import-export test`, `pnpm test:accounting`, `pnpm typecheck`, and `pnpm lint`. Update backup/schema docs.

## Completion criteria
Snapshot boundary is complete for currently shipped entities, forward-compatible warnings are explicit, and invalid restores do not write to active data.

