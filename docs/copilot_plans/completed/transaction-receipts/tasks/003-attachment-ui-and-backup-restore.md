# 003 - Add transaction UI and media-aware backup/restore

**Status:** done

Plan: [Transaction receipt attachments](../plan.md)

## Goal and scope

Integrate camera/photo/PDF selection, attachment management, and the approved media-aware backup/restore flow.

## Prerequisites and verified files

Depends on [001 - Define media and backup container contract](001-media-and-backup-contract.md) and [002 - Persist attachment metadata and local files](002-attachment-persistence-and-storage.md). Inspect `apps/mobile/src/screens/TransactionDetailScreen.tsx`, `apps/mobile/src/screens/SettingsScreen.tsx`, and their tests.

## Outcomes and invariants

- Support attach, accessible list/preview/open, and confirmed removal from transaction detail, plus staged receipt selection during transaction creation.
- Preserve screen content and drafts across picker/auth interruptions; surface permission, unsupported, missing, and storage failures.
- Export a versioned package containing all included attachment bytes and validated metadata.
- Stage and validate restore before replacing active data; recover to the previous usable dataset on media or database failure.
- Never silently omit an attachment; explain backup size, sensitivity, and failed cleanup.

## Tests and documentation

Add mobile and backup tests for camera/library/document-picker flows, preview/removal, size and permission failures, full round-trip, corrupt/missing files, and failed replacement recovery. Run `pnpm --filter @expense/mobile test`, `pnpm --filter @expense/import-export test`, `pnpm --filter @expense/database test`, `pnpm typecheck`, `pnpm lint`, and `pnpm build`. Update backup, privacy, schema, and user guidance.

## Completion criteria

Users can manage receipts offline and complete backups restore both database records and media, or fail without losing the prior usable dataset.
