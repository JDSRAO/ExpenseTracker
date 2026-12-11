# Opening balances and verification

**Status:** pending

**Plan:** [Account management](../plan.md)

## Goal and scope
Complete opening-balance setup and safe correction behavior for accounts.

## Dependencies and files to inspect
Depends on `001-account-lifecycle`. Inspect `packages/ledger/src/builders.ts`, `packages/ledger/src/__tests__/accounting.test.ts`, and `docs/accounting-rules.md`.

**Prerequisite task files:** [001 - Account lifecycle](001-account-lifecycle.md).

## Outcomes and invariants
Post opening balances through the ledger with an explicit date and equity account. Correct a posted amount only through reversal/replacement; preserve audit metadata and explain the confirmation step.

## Verification and docs
Add deterministic tests for positive/negative normal balances and correction history. Run `pnpm test:accounting`, `pnpm --filter @expense/mobile test`, `pnpm typecheck`, and `pnpm lint`. Update account guidance if needed.

## Completion criteria
Opening balance affects account/equity only, never income/expense; all writes are atomic and the UI presents the correction history.

