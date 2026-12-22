# Backup and restore

MVP backups are clearly labeled **unencrypted JSON snapshots**. Snapshot format version 1 records
the database schema version and UTC creation time, and includes workspaces, accounts, credit cards,
categories, payment modes, savings and debt goals, goal allocations, transactions, refund relations,
journal batches and entries, the operation log, and import audit collections. The goal collections
are absent in older snapshots and require snapshot schema version 8 or newer. The import audit
collections may be absent in older snapshots.

The existing version-1 repository checksum is a 64-bit FNV-1a hash of canonicalized snapshot
contents. It detects accidental content changes; it is not a cryptographic authenticity mechanism,
and does not authenticate the snapshot metadata. The import/export package has a separate backup
shape and checksum contract; it is not interchangeable with repository snapshots.

Restore validates the checksum, supported schema version, record shape, IDs, timestamps,
relationships (including refund relations), and balanced journal batches before starting
replacement. The validated data is then written within one SQLite transaction, with integrity and
foreign-key checks before commit.
If validation or any transactional write fails, SQLite rolls back the replacement and leaves the
active dataset unchanged. Restore never migrates or resets a database to recover from a failed
restore. Backups are unencrypted, so users must protect the file as sensitive financial data.

## Mobile Settings workflow

In **Settings → Export and backup**, choose **Create and share unencrypted backup** to create a
JSON snapshot and open the platform share sheet. Choose a secure destination and verify that the
file was saved; the app cannot confirm what the destination app did with the shared file. The
temporary share copy is removed after sharing.

To restore, select a local JSON file with **Choose backup file**. Settings validates compatibility,
the checksum, and record relationships without replacing data, then previews the schema and record
counts. The preview warns if an older snapshot omits CSV import audit history. Choose **Restore this
backup** to see a final destructive confirmation. Confirming replaces **all local workspaces and
database contents**, not only the active workspace. Canceling the picker, preview, or final
confirmation leaves the active database unchanged. A validation or transactional restore failure
is reported with a retry/choose-another-file next step; the atomic restore transaction preserves
the current dataset on failure.
