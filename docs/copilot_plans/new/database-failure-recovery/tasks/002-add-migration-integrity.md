**Status:** pending

# 002 - Add Migration Integrity

[Back to plan](../plan.md)

## Dependencies

- [001 - Reproduce database failure](001-reproduce-database-failure.md)

## Goal

Make migration completion and core schema validity explicit before repository reads.

## Files and packages to inspect

- [migrations.ts](../../../../../packages/database/src/migrations.ts)
- [errors.ts](../../../../../packages/database/src/errors.ts)
- [types.ts](../../../../../packages/database/src/types.ts)
- [repository.test.ts](../../../../../packages/database/src/__tests__/repository.test.ts)

## Outcomes

- Validate required core tables after migrations complete.
- Detect an applied migration whose expected table or column is missing.
- Keep migration execution atomic.
- Preserve existing journal batches, postings, transactions, and operation history.
- Use typed migration/storage errors instead of untyped string-only failures.

## Focused invariant tests

Add deterministic tests covering:

- A fresh database reaches current schema version.
- Missing core tables are detected.
- A migration marked applied with missing tables is repaired additively.
- Existing journal data survives an interrupted or repaired upgrade.
- Future schema versions remain unsupported.

## Verification

- `pnpm --filter @expense/database test`
- `pnpm test:accounting`

## Completion criteria

- `migrateDatabase` returns only after core schema validation passes.
- No recovery path recreates or deletes the database.
- The focused migration tests pass.
