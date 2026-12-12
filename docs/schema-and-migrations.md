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

Financial operations insert a transaction and all its journals/postings inside one
`withTransactionAsync` scope. Triggers reject posting updates/deletes after insertion. Corrections
use additional rows. The database contains the complete migration history and never auto-resets.
