# Reconciliation service

**Status:** pending

## Goal and scope
Persist reconciliation sessions and calculate balances/activity from existing ledger read models.

## Dependencies and files to inspect
Depends on account management. Inspect reconciliation domain model, database migrations/repository, ledger balances, and account activity query.

## Outcomes and invariants
Persist account, statement date/balance, included entry IDs, difference, and status; validate currency/workspace/date. Any adjustment is a separate balanced journal; never mutate source postings.

## Verification and docs
Add deterministic matched/mismatch/reopen/adjustment tests and migration coverage. Run `pnpm test:accounting`, `pnpm --filter @expense/database test`, `pnpm typecheck`, and `pnpm lint`. Update schema/data dictionary.

## Completion criteria
Reconciliation result is derived reproducibly and correction path preserves ledger audit history.

