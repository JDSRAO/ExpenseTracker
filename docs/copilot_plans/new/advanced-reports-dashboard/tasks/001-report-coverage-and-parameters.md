# Report coverage and parameters

**Status:** pending

## Goal and scope
Verify report contracts cover required MVP outputs and stable serializable filters.

## Dependencies and files to inspect
Coordinate with transfer, refund, card, and budget plans. Inspect `packages/reporting/src/index.ts`, reporting tests, and `docs/report-definitions.md`.

## Outcomes and invariants
Map every requested report to an existing generator or a concrete gap; preserve workspace/date/account/category/payment/currency/refund parameters, original/converted amounts, timestamp and empty flag. Do not query mutable balances.

## Verification and docs
Add deterministic fixtures for missing coverage and parity against ledger calculations. Run `pnpm --filter @expense/reporting test`, `pnpm test:accounting`, `pnpm typecheck`, and `pnpm lint`. Update report definitions.

## Completion criteria
Every approved report is typed, serializable, ledger-derived, and covered by deterministic fixtures.

