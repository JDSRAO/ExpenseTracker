# 002 - Persist profiles and extend backup

**Status:** pending

Plan: [Saved CSV import profiles](../plan.md)

## Goal and scope

Persist validated profiles locally and include them in validated snapshots without breaking older backup restore.

## Prerequisites and verified files

Depends on [001 - Define profile contract and matching](001-profile-contract-and-matching.md). Inspect `packages/database/src/migrations.ts`, `packages/database/src/repository.ts`, `packages/database/src/types.ts`, and `packages/database/src/__tests__/repository.test.ts`.

## Outcomes and invariants

- Append an additive migration after the current schema version; preserve IDs, workspace isolation, timestamps, schema versions, revisions, and operation-log records.
- Validate profiles before insert/update; archive rather than deleting history needed by import batches.
- Extend backup creation, validation, and restore; accept prior snapshots without profiles and reject invalid/cross-workspace references before replacement.
- Keep profile changes separate from immutable journal records and atomically write profile plus operation-log changes.

## Tests and documentation

Add migration-upgrade, CRUD/validation, operation-log, old/new snapshot round-trip, cross-workspace rejection, and restore-rollback tests. Run `pnpm --filter @expense/database test`, `pnpm --filter @expense/import-export test`, `pnpm test:accounting`, `pnpm typecheck`, and `pnpm lint`. Update schema, data dictionary, and backup/import guides.

## Completion criteria

Profiles survive restart and valid restore; old backup behavior remains covered; all listed commands pass.
