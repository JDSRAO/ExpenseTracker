# Report coverage and parameters

**Status:** pending

**Plan:** [Advanced reports and dashboard](../plan.md)

## Goal and scope
Verify report contracts cover required MVP outputs and stable serializable filters.

## Dependencies and files to inspect
Coordinate with transfer, refund, card, and budget plans. Inspect `packages/reporting/src/index.ts`, reporting tests, and `docs/report-definitions.md`.

**Prerequisite task files:** [001 - Category lifecycle](../../../completed/category-management/tasks/001-category-lifecycle.md); [001 - Split entry contract](../../../completed/split-transactions/tasks/001-split-entry-contract.md); [001 - Refund links and posting](../../../completed/refunds-corrections/tasks/001-refund-links-and-atomic-posting.md); [001 - Transfer persistence and rates](../../../completed/transfers-fees-fx/tasks/001-transfer-persistence-and-rates.md); [002 - Budget management and read model](../../../completed/budget-workflows/tasks/002-budget-management-and-read-model.md); [001 - Reconciliation service](../../../completed/reconciliation/tasks/001-reconciliation-service.md); [001 - Card ledger integration](../../../completed/basic-card-purchase-repayment/tasks/001-card-ledger-integration.md); [001 - Card statement contract](../../../completed/credit-card-statements-reminders/tasks/001-card-statement-contract.md).

## Outcomes and invariants
Map every requested report to an existing generator or a concrete gap; preserve workspace/date/account/category/payment/currency/refund parameters, original/converted amounts, timestamp and empty flag. Do not query mutable balances.

## Verification and docs
Add deterministic fixtures for missing coverage and parity against ledger calculations. Run `pnpm --filter @expense/reporting test`, `pnpm test:accounting`, `pnpm typecheck`, and `pnpm lint`. Update report definitions.

## Completion criteria
Every approved report is typed, serializable, ledger-derived, and covered by deterministic fixtures.

