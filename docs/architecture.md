# Architecture

The repository is a strict TypeScript pnpm workspace orchestrated by Turborepo. Product behavior is
partitioned so finance rules can be tested without React Native or a device.

## Dependency boundaries

`domain` and `validation` have no UI, network, or database dependencies. `ledger` depends on those
pure packages and converts user intent into balanced immutable journal entries. `database` is the
SQLite adapter and owns atomic writes, migrations, and the operation log. `reporting`,
`import-export`, and `sync-contracts` consume these interfaces. `mobile` composes services and owns
navigation only; reusable accessible components live in `ui`.

No package may import from the mobile app. Cross-package imports use package exports rather than
relative paths.

## Runtime data flow

1. A UI action is converted to a validated command.
2. A ledger builder creates postings and proves the journal invariant.
3. `database` executes the journal, domain records, and operation-log changes in one transaction.
4. Read models, account balances, budgets, and reports derive from posted journal rows.
5. Exports and backups serialize stable IDs and validate them without network access.

## Financial authority

`journal_postings` is the source of truth. Accounts have no mutable `balance` column. A cache may be
introduced only behind a repository contract and with equivalence tests.

Account type, classification, currency, and credit-card relationship are immutable repository
fields because they determine ledger semantics and historical account interpretation. The mobile
account editor may offer these values while creating an account, but in edit mode it renders them
as read-only fixed values instead of issuing a repository update that can change them.

## Local dates and time

Creation and update timestamps are UTC ISO strings. Financial dates retain the selected local
calendar date as `YYYY-MM-DD`; reporting groups by that date and never shifts it through device time
zones. Recurrence calculations use calendar components, not millisecond duration.

## Errors and recovery

Expected failures are typed domain, validation, migration, import, backup, or storage errors. The UI
presents the failure and a next action. Accounting commands never catch and suppress a failed
transaction; SQLite rolls the complete operation back.

Database initialization belongs to `@expense/database` and mobile repository/provider composition.
It validates core tables after migrations, repairs supported missing migration outcomes additively,
deduplicates concurrent initialization, and replaces rejected transient initialization promises so
a retry can start again. Mobile code classifies migration, storage, and unsupported-schema failures
into typed recovery states; only retryable states expose a retry action. Recovery never recreates or
deletes the active SQLite database.
