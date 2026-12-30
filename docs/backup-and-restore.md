# Backup and restore

MVP backups are clearly labeled **unencrypted JSON snapshots**. Snapshot format version 1 records
the database schema version and UTC creation time, and includes workspaces, accounts, credit cards,
credit-card statements, categories, payment modes, savings and debt goals, goal allocations,
transactions, refund relations, journal batches and entries, CSV profiles, the operation log, and
import audit collections. The goal collections
are absent in older snapshots and require snapshot schema version 8 or newer. The import audit
collections may be absent in older snapshots.
Funding events are included from snapshot schema version 15. Schema 14 and older snapshots remain
restorable when `fundingEvents` is absent. If present, every event must link to one workspace,
savings goal and exact-currency goal account; optional transaction, batch, entry and correction
references must belong to the same workspace and be durable records. Idempotency keys must be unique,
money must match the goal account currency and scale, timestamps and archive state must be valid,
and every goal must have exactly one matching allocation row with no duplicate or broken link.

The existing version-1 repository checksum is a 64-bit FNV-1a hash of canonicalized snapshot
contents. It detects accidental content changes; it is not a cryptographic authenticity mechanism,
and does not authenticate the snapshot metadata. The import/export package has a separate backup
shape and checksum contract; it is not interchangeable with repository snapshots.

Repository snapshot contents include schema-version-9 `attachments` metadata so active and archived
receipt relationships are retained. Binary receipt files remain outside the JSON snapshot and are
included only by the versioned media container defined below.
Schema-version-10 snapshots also include active and archived `csvProfiles` metadata. Older JSON
snapshots remain valid when `csvProfiles` is absent; restoration adds no profiles unless the
collection is present. Profile records require supported workspace, account, category, and
payment-mode references, and restore rejects cross-workspace or malformed profiles before replacement.

Restore validates the checksum, supported schema version, record shape, IDs, timestamps,
relationships (including refund relations), category hierarchy, and balanced journal batches before
starting replacement. A category `parentId` must reference a same-workspace, same-type category, must
be top-level (a child cannot have a child, so depth above two is rejected), and must not form a cycle.
Snapshots that violate these rules are rejected with a `BackupValidationError` before the active
data is replaced. Older snapshots that were accepted before this check may now be rejected if they
contain invalid category hierarchies; such files need to be corrected before they can be restored.
The validated data is then written within one SQLite transaction, with integrity and
foreign-key checks before commit.
If validation or any transactional write fails, SQLite rolls back the replacement and leaves the
active dataset unchanged. Restore never migrates or resets a database to recover from a failed
restore. Backups are unencrypted, so users must protect the file as sensitive financial data.

Startup database recovery is separate from backup restore. It validates the existing SQLite schema,
re-runs only supported missing migrations additively, and retries transient initialization without
recreating the database. A future-schema database or an unresolved migration is not treated as a
restorable reset; the app presents a support or compatible-backup action while preserving existing
data.

## Receipt media backup contract

The versioned media package is a ZIP archive named for the export and contains:

- `manifest.json`: container format, container version, creation time, database entry,
  database checksum, schema version, and the attachment manifest.
- `database/backup.json`: the existing SQLite JSON snapshot.
- `media/<stableAttachmentId>`: one app-private copy per attachment, with no external URI
  or user-controlled path.

Media package format version 1 supports JPEG, PNG, HEIC, HEIF, and PDF attachments. Each file
is at most 25 MiB (26,214,400 bytes). Every attachment has a stable opaque ID, workspace and
transaction associations, MIME type, byte length, and SHA-256 checksum. IDs contain only
letters, digits, `_`, or `-`, and archive paths are exactly `media/<stableAttachmentId>`.
Original file names are descriptive metadata only and are never used as archive paths.

The mobile archive adapter uses the standard ZIP container format with uncompressed entries and
CRC-32 validation, implemented locally to avoid Hermes-incompatible dynamic codec imports. Camera
capture and photo selection use `expo-image-picker`; PDF and other document selection use the
existing `expo-document-picker`; app-private media and staged copy I/O use `expo-file-system`.

## Staged restore and recovery

Restore has a preflight/staging phase before the active database or media is replaced. It validates
the container and database formats, supported schema versions, manifest relationships, duplicate
IDs and paths, every attachment limit and checksum, and every required archive entry. It stages
database and media in private temporary locations and retains copies of the active database and
media until replacement succeeds.

The database replacement remains a SQLite transaction. The media replacement is a separate
filesystem operation. Therefore, this contract does **not** claim a single cross-resource atomic
transaction. If media replacement or a later step fails, recovery restores the active media first
and then the active SQLite data, reports the failure, and does not mark the restore committed
until both checks pass. If recovery itself cannot fully restore either resource, the app reports
that explicitly and directs the user to a protected backup; it never silently deletes or resets
the previous dataset.

Old JSON backups with `expense-tracker-sqlite-snapshot` or `expense-tracker-backup` format version
1 remain restorable because their database records are preserved. They contain no media, so restore
must preview that no receipts are included and must not claim that attachments were recovered.

## Mobile Settings workflow

In **Fast Entry**, users may optionally choose a receipt from the camera, photo library, or
document/PDF picker before saving. The selected file remains in the unsaved entry draft until the
transaction is saved. Saving creates the transaction first, then copies and validates each receipt
and persists its attachment metadata. If a receipt cannot be stored, the transaction remains saved
and the next screen explains the attachment failure. Canceling or discarding the entry discards
the pending selection.

In **Settings → Export and backup**, choose **Create and share unencrypted backup** to create a
versioned media-aware ZIP package and open the platform share sheet. The package includes the
database snapshot and every active receipt file byte. Choose a secure destination and verify that
the file was saved; the app cannot confirm what the destination app did with the shared file. The
temporary share copy is removed after sharing, and failed cleanup is reported rather than hidden.

To restore, select a local ZIP or legacy JSON file with **Choose backup file**. Settings validates
compatibility, checksums, manifest relationships, and every required receipt file before replacing
data, then previews the schema and record counts. ZIP restore stages receipt files, preserves a
copy of the prior database and media, replaces the SQLite data and then media, and recovers the
prior usable dataset if either replacement or later reload fails. If recovery itself cannot fully
succeed, the app reports the protected backup explicitly. Legacy JSON restores remain supported
but show that no receipt file bytes are included. A ZIP package or JSON validation failure leaves
the active dataset unchanged. Canceling the picker, preview, or final confirmation also leaves the
active database unchanged.
