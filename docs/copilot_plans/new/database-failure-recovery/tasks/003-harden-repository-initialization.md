**Status:** pending

# 003 - Harden Repository Initialization

[Back to plan](../plan.md)

## Dependencies

- [002 - Add migration integrity](002-add-migration-integrity.md)

## Goal

Prevent initialization rejection state and workspace bootstrap failures from blocking safe retries.

## Files and packages to inspect

- [sqliteRepository.ts](../../../../../apps/mobile/src/data/sqliteRepository.ts)
- [FinanceProvider.tsx](../../../../../apps/mobile/src/state/FinanceProvider.tsx)
- [types.ts](../../../../../apps/mobile/src/data/types.ts)
- [repository.ts](../../../../../packages/database/src/repository.ts)

## Outcomes

- Reset or replace initialization state after a transient failure.
- Retry migration and workspace bootstrap without recreating SQLite.
- Seed `Personal` only after schema validation succeeds and no workspace exists.
- Preserve stable workspace selection when it remains available.
- Avoid concurrent initialization races.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/database test`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- Retry succeeds after a first transient failure.
- A permanent migration failure remains blocked and does not seed partial workspace state.
- Existing workspace selection is retained on successful retry.
