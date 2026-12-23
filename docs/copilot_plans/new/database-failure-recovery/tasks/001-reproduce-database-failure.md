**Status:** pending

# 001 - Reproduce Database Failure

[Back to plan](../plan.md)

## Goal

Capture the exact SQLite state and migration failure causing missing core tables.

## Prerequisites

None.

## Files and packages to inspect

- [sqliteRepository.ts](../../../../../apps/mobile/src/data/sqliteRepository.ts)
- [migrations.ts](../../../../../packages/database/src/migrations.ts)
- [repository.test.ts](../../../../../packages/database/src/__tests__/repository.test.ts)
- [package.json](../../../../../apps/mobile/package.json)

## Outcomes

- Record whether migration initialization throws, omits a migration, or detects missing tables.
- Confirm whether the failure reproduces on Expo web and native SQLite.
- Capture the schema version and presence of `workspaces`, `accounts`, `categories`,
  `payment_modes`, and `schema_migrations`.
- Preserve a reproduction fixture or named test setup if one is needed.

## Verification

- Run `pnpm --filter @expense/database test`.
- Run `pnpm --filter @expense/mobile test`.
- Run the live web app and inspect only the initialization behavior needed for diagnosis.

## Completion criteria

- The root failure is documented in the implementation notes for this task or in code comments
  only where necessary.
- Existing database data is not modified during reproduction.
- A deterministic failing test or recorded reproduction fixture exists before behavior changes.
