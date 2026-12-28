# CSV import

The importer works locally and is resumable by stable `batchId + sourceRowId`.

1. Parse quoted delimiters, multiline fields, and UTF-8 text without dropping rows.
2. Preview and explicitly map transaction date, description, amount/sign, currency, account,
   category, and optional payment mode. Imported payment-mode mappings use stable payment-mode IDs;
   mode names are display labels and are not inferred.
3. Configure date format, decimal/grouping separators, and positive/negative convention.
4. Validate every row. Missing account, currency, or incompatible signs are errors, never inferred.
5. Fingerprint source values and detect candidates already posted, including repeated rows in the
   selected file.
6. Confirm valid rows; skipped and invalid rows remain visible in the import audit.
7. Post each batch atomically, or commit idempotent chunks with the same batch ID.

Import commits use a stable batch ID and `sourceRowId` for every source row. The durable audit
records mappings, raw/validation data, fingerprint, outcome, retry count and posting references.
Rows finish as imported, rejected, duplicate, skipped or failed. A duplicate is skipped unless the
caller explicitly chooses `IMPORT_AS_NEW`; retries reuse the batch identity and journal
idempotency keys. Failed batches preserve their audit state and can be retried after the cause is
fixed. Import commits are bounded to at most 100 source rows per call.

The mobile guided import is a local wizard reached from Settings. It selects a device CSV, shows
the detected preview and explicit column mappings, and requires the user to confirm date format,
decimal and sign conventions, currency, account, category, and optional payment mode. It lists
valid, rejected, and within-file duplicate candidates before posting. Matches against prior imports
are detected during commit and shown in the completion summary; the user can choose to skip matches
or import them as new. Row-level outcomes remain in the audit. A failed batch may be retried with
the same stable batch identity.

Category mapping is hierarchy-aware and exact. A category value must be the stable ID of an
eligible leaf (a standalone category or a child category). Category names are display labels and are
never matched or inferred. A parent category ID is rejected with `CATEGORY_PARENT_NOT_ELIGIBLE`
rather than converted to a child; unknown, archived, or inactive IDs are rejected with
`CATEGORY_NOT_ELIGIBLE`. The commit step re-checks eligibility and rejects parent rows as
`ROW_NOT_POSTABLE`. Transaction amounts, currency, and accounts are never inferred from the category.

Saved CSV profiles are workspace-scoped configuration snapshots. They store normalized header
layout, delimiter, date and number conventions, stable column mappings, and explicit currency,
account, category, and optional payment-mode selections; they do not contain source transaction
rows. Profiles match by a normalized, ordered header and delimiter fingerprint. Exact matches may
suggest configuration, while changed headers, normalized duplicate headers, and profiles from
other workspaces are reported as non-matches. Suggestions never bypass preview or confirmation,
and archived or unavailable references must be corrected before preview or commit.
Profiles are durable, revisable, and archivable records. Updates and archive operations append
operation-log metadata and survive backup/restore. Legacy snapshots without profiles remain
restorable; schema-10 snapshots validate profile references before the database is replaced.

`ImportAdapter` is the bank-format extension point. It may only propose mappings; the caller still
confirms missing business fields. Native bank adapters and PDF/OFX/QIF are Phase 2/3 items.
