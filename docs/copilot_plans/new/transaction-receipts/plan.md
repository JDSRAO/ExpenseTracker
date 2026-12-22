# Transaction receipt attachments

**Status:** planned

## Goal and user value

Let users keep local proof of purchases with the transaction, without changing the financial record or requiring network access.

## Scope and exclusions

Support multiple images from camera/photo library and PDF files, at most 25 MiB per attachment. Store files in app-private device storage and include their contents in a versioned backup package. Provide attach, view, and remove/archive behavior from transaction details.

Exclude cloud media storage, OCR, automatic transaction extraction/classification, journal edits, and treating an attachment as proof that a transaction is correct.

## Assumptions and open questions

- Attachments are associated with a transaction in the same workspace and use stable IDs.
- Backup restore stages and validates all media before replacing active data. SQLite and filesystem changes cannot be one native transaction; the restore contract must guarantee recoverability and never expose a half-restored active dataset.
- Preserve original file content; no EXIF/PDF metadata rewriting in the first version. Warn users that attachments may contain sensitive information.
- An attachment file/archive API and maintained Expo-compatible picker/capture dependencies must be verified before dependency changes.

## Current behavior and source of truth

Transaction detail is in `apps/mobile/src/screens/TransactionDetailScreen.tsx`; Settings backup/restore uses `expo-file-system` and the database snapshot in `apps/mobile/src/screens/SettingsScreen.tsx`, `packages/database/src/repository.ts`, and `packages/database/src/types.ts`. The current backup is JSON and contains no binary media. The mobile package has a document picker but no image-capture dependency.

## Proposed architecture and data flow

Keep camera, picker, and app-private file I/O in mobile/platform adapters. Persist stable attachment metadata and transaction/workspace relationships through the database package, including operation-log changes. Define a versioned backup container/manifest that references validated media entries and checksums; stage media and database contents before restore, retaining recoverable old data until replacement succeeds. Keep journal postings immutable and avoid a database-to-Expo dependency.

## End-to-end flow and states

1. User selects Add receipt on a transaction and chooses capture, photo library, or PDF.
2. The app validates type and 25 MiB size before copying into app-private storage and persists the relationship.
3. The transaction detail shows accessible attachment names/types, preview/open actions, and remove confirmation.
4. Permission denial, unsupported file, size limit, full storage, corrupt file, and missing-file cases explain recovery; transaction data remains usable.
5. Backup includes referenced files. Restore previews contents, validates manifest/checksums/limits, stages files, and confirms replacement. Failure leaves the prior active dataset usable.

## Risks and verification

Prevent path traversal, arbitrary external URI persistence, orphaned files, silent omissions, and database/media mismatch on restore. Test each platform's picker/camera permissions, restart persistence, corruption, cleanup, size limits, backup round-trip, and restore failure recovery. Do not claim cross-resource atomicity unless the staged recovery protocol proves it.

## Ordered tasks and dependencies

1. [001 - Define media and backup container contract](tasks/001-media-and-backup-contract.md) — independent; verify APIs, format, staging, and recovery before implementation.
2. [002 - Persist attachment metadata and local files](tasks/002-attachment-persistence-and-storage.md) — depends on task 001's stable media/manifest contract.
3. [003 - Add transaction UI and media-aware backup/restore](tasks/003-attachment-ui-and-backup-restore.md) — depends on tasks 001 and 002.
4. [004 - Complete and archive plan](tasks/004-complete-and-archive-plan.md) — depends on tasks 001–003.

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Only supported image/PDF files up to 25 MiB are stored, with explicit permission/storage errors. | [001](tasks/001-media-and-backup-contract.md), [002](tasks/002-attachment-persistence-and-storage.md), [003](tasks/003-attachment-ui-and-backup-restore.md) | Contract, storage, and mobile tests cover type/size/permission/storage failures. |
| AC-02: Attachment metadata is workspace-safe, stable, and associated with the correct transaction without modifying its journal. | [002](tasks/002-attachment-persistence-and-storage.md), [003](tasks/003-attachment-ui-and-backup-restore.md) | Database relationship/operation-log tests and mobile transaction-detail tests. |
| AC-03: Backup/restore validates and restores media and database contents with recoverable failure behavior. | [001](tasks/001-media-and-backup-contract.md), [003](tasks/003-attachment-ui-and-backup-restore.md) | Round-trip, corruption, staging, and failed-restore tests preserve prior active data. |
