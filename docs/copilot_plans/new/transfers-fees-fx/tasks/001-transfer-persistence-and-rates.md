# Transfer persistence and rates

**Status:** pending

**Plan:** [Transfers, fees, and foreign currency](../plan.md)

## Goal and scope
Persist transfer transactions and fee entries using the existing ledger batch builder.

## Dependencies and files to inspect
Depends on `account-management` for user creation/selection of accounts. Inspect `packages/ledger/src/builders.ts`, `packages/database/src/repository.ts`, `docs/accounting-rules.md`, and ADR 0004.

**Prerequisite task files:** [001 - Account lifecycle](../../../completed/account-management/tasks/001-account-lifecycle.md).

## Outcomes and invariants
Require distinct valid accounts; preserve both original amounts; require exact explicit rate and any documented FX posting; append fee as a separate expense in the same atomic batch. Enforce idempotency.

## Verification and docs
Add deterministic balanced/unbalanced, failure/retry, and fee tests. Run `pnpm test:accounting`, `pnpm --filter @expense/database test`, `pnpm typecheck`, and `pnpm lint`. Update multi-currency guidance only if assumptions change.

## Completion criteria
No partial transfer is possible; transfer flows are excluded from income/expense and the fee is reported as expense.

