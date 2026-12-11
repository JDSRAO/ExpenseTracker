# Guided mobile import

**Status:** pending

**Plan:** [Guided CSV import](../plan.md)

## Goal and scope
Build the accessible local import wizard over the validated import service.

## Dependencies and files to inspect
Depends on `001-import-commit-contract`. Inspect mobile Settings/navigation, `packages/import-export` contracts, and shared UI components.

**Prerequisite task files:** [001 - Import commit contract](001-import-commit-contract.md).

## Outcomes and invariants
Provide file selection, preview/mapping, date/decimal/sign settings, account/category mapping, duplicate/error review, valid-row confirmation, progress, completion summary, and retry recovery. Explain offline/local file handling and never hide row-level issues.

## Verification and docs
Add mobile tests for mapping, validation recovery, cancellation, and summary; run `pnpm --filter @expense/mobile test`, `pnpm --filter @expense/import-export test`, `pnpm --filter @expense/database test`, `pnpm typecheck`, and `pnpm lint`.

## Completion criteria
Users can complete and recover an import without network access and see a clear disposition for every row.

