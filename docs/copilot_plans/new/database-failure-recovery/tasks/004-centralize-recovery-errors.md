**Status:** pending

# 004 - Centralize Recovery Errors

[Back to plan](../plan.md)

## Dependencies

- [002 - Add migration integrity](002-add-migration-integrity.md)

## Goal

Map storage, migration, and future-schema failures to typed recovery information.

## Files and packages to inspect

- [errors.ts](../../../../../packages/database/src/errors.ts)
- [FinanceProvider.tsx](../../../../../apps/mobile/src/state/FinanceProvider.tsx)
- [sqliteRepository.ts](../../../../../apps/mobile/src/data/sqliteRepository.ts)
- Existing unavailable-state implementations in mobile screens.

## Outcomes

- Expose stable recovery categories such as migration, storage, and unsupported schema.
- Keep underlying error details available only for logs or secondary diagnostics.
- Provide one consistent next-action copy for retryable states.
- Prevent duplicate-submission or retry effects across connected data queries.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/database test`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- Primary UI never relies on raw SQLite table names or SQL strings.
- The app distinguishes retryable and non-retryable states.
- No accounting data is modified while classifying an error.
