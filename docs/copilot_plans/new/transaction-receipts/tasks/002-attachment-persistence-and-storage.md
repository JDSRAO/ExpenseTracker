# 002 - Persist attachment metadata and local files

**Status:** pending

Plan: [Transaction receipt attachments](../plan.md)

## Goal and scope

Add validated, durable attachment metadata and an app-private file-store adapter.

## Prerequisites and verified files

Depends on [001 - Define media and backup container contract](001-media-and-backup-contract.md). Inspect `packages/domain/src/models.ts`, `packages/validation/src/records.ts`, `packages/database/src/migrations.ts`, `packages/database/src/repository.ts`, and `apps/mobile/src/data/sqliteRepository.ts`.

## Outcomes and invariants

- Append an additive migration after the current database schema; validate workspace/transaction relationships and stable IDs.
- Store safe relative media keys, not transient picker URIs; validate size, MIME/type, and content/checksum at the storage boundary.
- Record every metadata change in the operation log; remove or archive metadata and files with explicit, recoverable cleanup behavior.
- No changes to transaction, journal, or posting payloads.

## Tests and documentation

Add migration-upgrade, cross-workspace rejection, storage/restart, oversize/type failure, cleanup, and operation-log tests. Run `pnpm --filter @expense/database test`, `pnpm --filter @expense/mobile test`, `pnpm typecheck`, and `pnpm lint`. Update schema and data dictionary.

## Completion criteria

Attachment metadata and private files persist and validate after restart; all failure cases leave transaction history unchanged.
