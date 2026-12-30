# Schema and migrations

Migrations are monotonic, append-only TypeScript/SQL steps registered in the database package.
`PRAGMA user_version` records the applied schema. SQLite foreign keys are enabled before every
write. `PRAGMA integrity_check` and application invariants are checked before restore completion.

1. Open the existing database read/write.
2. Validate it can be opened; never delete it to recover an ordinary migration error.
3. Run each unapplied migration in one SQLite transaction.
4. Verify required tables, indexes, and journal triggers.
5. Record the new schema version only after all migration SQL succeeds.
6. Return a typed recoverable error with backup/restore guidance if validation fails.

Core-table and required-column validation runs after migration completion. If migration records
exist but their expected schema objects are missing, supported migrations are re-run additively
and without deleting existing rows. An applied migration may therefore be repaired, but a future
schema version remains unsupported and is reported without mutation or recreation. Migration and
storage failures are exposed to the mobile provider as typed recovery categories, allowing screens
to distinguish retryable transient failures from permanent unsupported-schema states.

Account records have no migration-specific change in this update. Their persisted type,
classification, currency, and credit-card relationship remain immutable repository fields. Account
name is the editable account detail; migration and restore validation retain those immutable
relationships.

Schema version 2 removes the payment mode `code` column and removes `code` from serialized
payment-mode payload JSON. Migration 2 recreates `payment_modes` while copying each row's ID,
workspace ID, archive timestamp, and remaining payload fields. Payment-mode identity and historical
transaction `paymentModeId` linkage therefore remain stable. Active payment-mode names are unique
after normalized case-insensitive comparison; archive and inactive records do not participate in
new-activity uniqueness checks.

Schema version 4 adds the additive `credit_cards` table. It stores stable card identity and metadata
payloads plus a workspace, linked-liability-account, currency, and archive relationship. Each card
must link one liability account classified as `CREDIT_CARD`; the account's `creditCardId` and the
card record remain bidirectionally consistent. Card balances and available credit are not stored;
they derive from immutable journal postings.

Schema version 5 adds `import_batches` and `import_rows` for durable CSV import audit and retry.
Batch IDs and source-row IDs are stable keys; row records retain source fingerprints, validation
results, outcomes, retry counts, errors, and ledger references. Workspace/fingerprint and
batch/outcome indexes support duplicate checks and import summaries.

Schema version 6 adds `refund_relations`, linking each posted purchase-refund transaction to its
original transaction and split with an exact original-currency amount and attribution policy.
Relations have stable IDs, workspace/original/refund indexes, and foreign keys to both transactions.
Refund journals, relation rows, and their operation-log records are committed atomically. Cumulative
refund limits are checked against persisted relations inside that same transaction. Correction
reversal/replacement pairs continue to use immutable journal batches and are idempotent by batch key.

Schema version 7 adds `reconciliation_sessions` for durable account statement snapshots. Each
session stores its workspace/account, local statement date, exact statement and ledger balances,
derived difference, included posted journal-entry IDs, status, and UTC creation/update timestamps.
The account/workspace foreign keys and account/date index support history lookup. Session creation
and status changes are committed with their operation-log records; reopening changes only the
session status and sync revision, retaining the snapshot and its operation history. Reconciliation
never edits or deletes posted journals. An adjustment must be explicitly posted as a separate
balanced journal batch.

Schema version 8 adds `savings_goals`, `goal_allocations`, and `debt_goals`. Savings goals link to
asset accounts and allocations are planning metadata with stable goal/allocation IDs; they never
create journal postings or store a copied account balance. Debt goals link to liability accounts
and persist starting normalized balances as metadata only. Goal and allocation updates, archive
state, and operation-log rows commit atomically. Allocation increases are checked against a fresh
ledger-derived account balance inside the write transaction.

Schema version 9 adds `transaction_receipts` for validated local transaction attachment metadata.
Each row is keyed by a stable attachment ID and links one workspace and one transaction; archive
state and UTC timestamps are persisted without changing transaction or journal payloads. The
`media_key` is a safe relative `media/<id>` path, and the row records MIME type, byte length,
SHA-256 checksum, and original file name. Cross-workspace links are rejected at validation and
SQLite trigger boundaries. Metadata UPSERT/ARCHIVE changes append operation-log records.

Schema version 10 adds workspace-scoped `csv_profiles`. A profile stores normalized header layout,
delimiter, mapping/convention configuration, stable account/category/payment-mode references,
revision, UTC timestamps, archive state, and durable sync metadata. Cross-workspace account,
category, and payment-mode references are rejected by validation and SQLite triggers. Profile
UPSERT/ARCHIVE changes append operation-log records; archiving preserves historical profile
identity and does not change import batches or posted journals.

Schema version 11 adds workspace-scoped `recurring_rules` and `recurring_occurrences`. Rules retain
a stable income/expense transaction template, recurrence calendar components, inclusive end limit,
pause/end state, and next local calendar date. Occurrences use a uniqueness key of rule and
occurrence date, plus optional transaction and journal-batch references. A generated occurrence,
its cloned transaction, journal batch/postings, rule cursor update, and operation-log record are
committed together; repeated generation is duplicate-free.

Schema version 12 adds workspace-scoped `budgets`. A budget stores a stable identity, exact
workspace-currency minor amount, optional expense-category scope, calendar period type and bounds,
rollover and warning-threshold settings, refund attribution policy, UTC durable metadata, archive
state, and sync metadata. Category references remain in the workspace and must classify as expense.
The table has workspace/period and category indexes plus workspace/category triggers. Budget CRUD
updates the operation log in the same SQLite transaction. Budget totals derive from posted expense
category postings and refund corrections; the stored record never copies a mutable actual or balance.

Schema version 13 adds immutable `credit_card_statements`. Each snapshot stores card/account links,
cycle start/end dates, statement date, due date, a posted-at cutoff timestamp, exact opening and
closing liability balances, minimum-payment due, debit/credit/net liability movement totals, and the
included/late journal-entry IDs used for reconciliation. Card/date uniqueness prevents duplicate
snapshots; update/delete triggers enforce immutability. Late-posted entries are captured in a later
statement without mutating earlier snapshots.

Schema version 14 replaces the workspace `locale` payload field with `dateFormat`
(`DD/MM/YYYY`, `MM/DD/YYYY`, `YYYY-MM-DD`), `numberFormat` (`indian`, `international`,
`european`), and `firstDayOfWeek` (`sunday`, `monday`). The migration rewrites workspace JSON
payloads only: `en-IN` maps to indian/DD/MM/YYYY/monday, `en-US` maps to international/MM/DD/YYYY/sunday,
and any other value maps to international/YYYY-MM-DD/monday. It does not change amounts, transactions,
journal entries, or postings. Existing payloads that no longer contain `locale` are not rewritten.

Schema version 15 adds append-only `goal_funding_events` for savings-goal funding history. Events
retain stable identities, exact goal-account money, financial dates, linked goals/accounts,
transactions/batches/journal entries, corrections, archive metadata, operation/correlation/sync
metadata, and compound idempotency keys. Workspace, goal, transaction, account, and idempotency
indexes support lookup. Event updates and deletes are rejected; `goal_allocations` remains the only
mutable/current allocation record.
Backup restore validates event goal/account/workspace links, exact currency and scale, transaction,
batch and entry links, correction relationships, durable timestamps/archive state, idempotency
uniqueness, and a unique goal-allocation row matching the savings goal. Snapshot schema 14 and older
snapshots may omit the funding-event collection; a snapshot that declares funding events before
schema 15 is incompatible.

Category hierarchy (subcategory management, task 001) adds no table, column, index, trigger, or
migration. It uses the existing category `parent_id` relation and keeps category IDs, workspace and
type scope, and ledger accounts unchanged. The repository enforces, on create, update, and reparent,
a maximum of two levels: a parent must be top-level, a level-2 category cannot become a parent, and
self-parenting, cycles, cross-workspace or cross-type parents, and depth above 2 are rejected.
Reparenting and archiving never move or relabel historical transaction splits. Exact-leaf
eligibility for transaction entry is derived at read time and not stored. The posting path
(`postJournalBatch`) re-checks this at write time: a split referencing a parent with active children is
rejected, and no schema or migration change is involved.

Financial operations insert a transaction and all its journals/postings inside one
`withTransactionAsync` scope. Triggers reject posting updates/deletes after insertion. Corrections
use additional rows. The database contains the complete migration history and never auto-resets.

Backup snapshot format version 1 is separate from `PRAGMA user_version`. Restores accept positive
snapshot schema versions no newer than the initialized database and reject unsupported formats or
versions. Snapshot records and journal invariants are checked before replacement; replacement runs
in a single transaction and is committed only after SQLite integrity and foreign-key checks pass.
The restore path does not change schema migrations or the active schema version.
