# Import commit contract

**Status:** pending

## Goal and scope
Connect validated import rows to durable import audit and ledger posting.

## Dependencies and files to inspect
Depends on account/category selection contracts. Inspect `packages/import-export/src/index.ts`, `packages/database/src/repository.ts`, migrations, and import tests.

## Outcomes and invariants
Persist batch/source row IDs, mappings, validation outcomes, fingerprints, and retry status. Commit valid rows atomically or in idempotent batches; never infer missing currency/account/category. Define duplicate confirmation and failed-batch recovery.

## Verification and docs
Add database tests for restart/retry, duplicate prevention, rollback and row accounting. Run `pnpm --filter @expense/import-export test`, `pnpm --filter @expense/database test`, `pnpm test:accounting`, `pnpm typecheck`, and `pnpm lint`. Update import guide/data dictionary.

## Completion criteria
Each source row is imported, rejected, or explicitly marked duplicate/skipped; retries preserve batch identity and never double-post.

