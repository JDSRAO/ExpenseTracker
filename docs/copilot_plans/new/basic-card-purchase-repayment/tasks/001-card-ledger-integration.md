# Card ledger integration

**Status:** pending

**Plan:** [Basic card purchases and repayments](../plan.md)

## Goal and scope
Connect the existing card ledger builders to durable card/account relationships.

## Dependencies and files to inspect
Depends on `account-management`. Inspect `packages/domain/src/models.ts`, `packages/ledger/src/builders.ts`, database schema/repository, and card accounting tests.

**Prerequisite task files:** [001 - Account lifecycle](../../../completed/account-management/tasks/001-account-lifecycle.md).

## Outcomes and invariants
Represent a card as a linked liability account; persist card metadata needed for basic entry; post purchase allocations and repayments atomically with idempotency. Do not add a mutable balance.

## Verification and docs
Add deterministic purchase/partial/full repayment and rollback tests. Run `pnpm test:accounting`, `pnpm --filter @expense/database test`, `pnpm typecheck`, and `pnpm lint`. Update data dictionary/schema guide for durable fields.

## Completion criteria
Card balance and available-credit read model derive from ledger postings and tests prove repayment is not a second expense.

