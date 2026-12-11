# Refund links and posting

**Status:** pending

**Plan:** [Refunds and corrections](../plan.md)

## Goal and scope
Persist refund relations and correction batches through existing ledger builders.

## Dependencies and files to inspect
Depends on transaction history; split-specific allocation requires `split-transactions`. Inspect `packages/ledger/src/builders.ts`, database posting transactions, refund rules, and ADR 0005/0006.

**Prerequisite task files:** [001 - Split entry contract](../../split-transactions/tasks/001-split-entry-contract.md).

## Outcomes and invariants
Validate remaining refundable original-currency amount; link each refund to original transaction/split; preserve selected attribution policy; post reversal/replacement without editing prior journals. Make multi-row writes atomic and idempotent.

## Verification and docs
Add deterministic partial/cumulative, over-refund, card, correction and rollback tests. Run `pnpm test:accounting`, `pnpm --filter @expense/database test`, `pnpm --filter @expense/reporting test`, `pnpm typecheck`, and `pnpm lint`.

## Completion criteria
All refund and correction relations are durable, auditable, balanced, and reflected consistently in reports/budgets.

