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

Financial operations insert a transaction and all its journals/postings inside one
`withTransactionAsync` scope. Triggers reject posting updates/deletes after insertion. Corrections
use additional rows. The database contains the complete migration history and never auto-resets.
