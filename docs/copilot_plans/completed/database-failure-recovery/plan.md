**Status:** completed

# Database Failure Recovery

## Goal

Eliminate the local SQLite failures that currently make core dashboards, transactions, accounts,
reports, and entry flows unusable. Preserve existing ledger data, recover supported partially
migrated databases, and present calm, actionable recovery states instead of raw database errors.

## User value

Users can open the app reliably and complete local-finance workflows after startup or storage
failures. The app clearly distinguishes retryable transient issues from migrations that require
support, while never implying that data was discarded.

## Scope

- Reproduce the live web SQLite bootstrap failure.
- Validate the migrated schema before application reads.
- Add safe, additive migration and integrity checks.
- Harden provider initialization and retry behavior.
- Centralize typed database recovery states for mobile screens.
- Replace primary raw SQLite messages with user-facing copy.
- Add migration, provider, and focused mobile recovery tests.

## Explicit exclusions

- No database recreation or silent data reset.
- No changes to posted journal rows or immutable-ledger behavior.
- No UI redesign beyond database recovery presentation.
- No cloud synchronization behavior.
- No speculative changes to accounting rules or monetary calculations.

## Assumptions and open decisions

- The live Expo web database may contain a partially initialized or stale schema.
- A supported recovery is additive: rerun missing migrations or repair missing migration records
  without deleting existing rows.
- Future-schema databases are not recoverable by the current app and remain a support action.
- The implementation will expose typed error codes while keeping sensitive SQL details secondary.

## Current behavior

The mobile provider opens the SQLite repository and seeds a Personal workspace in
[FinanceProvider.tsx](../../../../apps/mobile/src/state/FinanceProvider.tsx) and
[sqliteRepository.ts](../../../../apps/mobile/src/data/sqliteRepository.ts). The database package runs
numbered migrations in [migrations.ts](../../../../packages/database/src/migrations.ts).
[repository.ts](../../../../packages/database/src/repository.ts) exposes `initialize()` and migration
through `SqliteExpenseRepository`.

Live review confirmed the app can show `no such table: accounts`, `no such table: workspaces`, and
`Error finalizing statement` on otherwise local-only workflows. Individual screens currently surface
raw error strings or general unavailable states.

## Proposed architecture

- Keep migration ownership in `@expense/database`.
- Keep repository initialization in `SqliteExpenseRepository`.
- Keep workspace bootstrap and retry state in `@expense/mobile` provider code.
- Map database errors to typed domain/UI recovery states.
- Validate required tables and schema version after migrations before returning from initialization.
- Use one SQLite transaction for each additive migration; do not touch ledger history during
  integrity recovery.

## Recovery flow

1. Open SQLite and enable foreign keys.
2. Detect the current migration state.
3. Run missing supported migrations additively.
4. Validate required core tables and migration version.
5. Seed the Personal workspace only when migration is complete and no workspaces exist.
6. On transient failure, retry initialization without rebuilding the database.
7. On migration or future-version failure, keep existing data available for backup/support and show
   a calm recovery state.

## Risks

- Expo web SQLite and native SQLite may report migration failures differently.
- A migration marked applied can correspond to an incomplete table set.
- Raw migration causes can contain sensitive or noisy implementation details.
- Repeated initialization currently caches the first rejected promise; retry must replace or reset
  that state safely.

## Task list

1. [001 - Reproduce database failure](tasks/001-reproduce-database-failure.md)
2. [002 - Add migration integrity](tasks/002-add-migration-integrity.md)
3. [003 - Harden repository initialization](tasks/003-harden-repository-initialization.md)
4. [004 - Centralize recovery errors](tasks/004-centralize-recovery-errors.md)
5. [005 - Update mobile recovery states](tasks/005-update-mobile-recovery-states.md)
6. [006 - Add mobile recovery tests](tasks/006-add-mobile-recovery-tests.md)
7. [007 - Verify database recovery](tasks/007-verify-database-recovery.md)
8. [008 - Complete and archive plan](tasks/008-complete-and-archive-plan.md)

## Acceptance criteria

- **AC1:** Missing core tables are detected before application reads and are not hidden as `no such table`.
- **AC2:** Missing supported migrations are completed additively and preserve existing ledger rows.
- **AC3:** Repeated initialization retries transient failures without recreating or deleting the database.
- **AC4:** Transactions, accounts, reports, entry choices, and dashboard load after successful recovery.
- **AC5:** Primary UI copy is calm and actionable; raw SQL details are not primary user content.
- **AC6:** Migration and recovery behavior has focused deterministic tests.

## Traceability

| Acceptance criterion | Task | Verification |
| --- | --- | --- |
| AC1 | [002 - Add migration integrity](tasks/002-add-migration-integrity.md), [003 - Harden repository initialization](tasks/003-harden-repository-initialization.md) | Missing-table test and repository initialization test |
| AC2 | [002 - Add migration integrity](tasks/002-add-migration-integrity.md), [001 - Reproduce database failure](tasks/001-reproduce-database-failure.md) | Upgrade fixture preserves existing transaction and journal data |
| AC3 | [003 - Harden repository initialization](tasks/003-harden-repository-initialization.md), [006 - Add mobile recovery tests](tasks/006-add-mobile-recovery-tests.md) | Retry test starts initialization again and succeeds |
| AC4 | [005 - Update mobile recovery states](tasks/005-update-mobile-recovery-states.md), [007 - Verify database recovery](tasks/007-verify-database-recovery.md) | Live web journey and focused mobile tests |
| AC5 | [004 - Centralize recovery errors](tasks/004-centralize-recovery-errors.md), [005 - Update mobile recovery states](tasks/005-update-mobile-recovery-states.md) | Screen assertions exclude primary SQL text |
| AC6 | [006 - Add mobile recovery tests](tasks/006-add-mobile-recovery-tests.md), [007 - Verify database recovery](tasks/007-verify-database-recovery.md) | Exact package tests, typecheck, lint, accounting suite |
