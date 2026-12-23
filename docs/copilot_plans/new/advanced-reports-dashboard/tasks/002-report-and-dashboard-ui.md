# Report and dashboard UI

**Status:** pending

**Plan:** [Advanced reports and dashboard](../plan.md)

## Goal and scope
Expose report parameters, details, and richer dashboard information in mobile.

## Dependencies and files to inspect
Depends on `001-report-coverage-and-parameters`; data-specific sections depend on the corresponding feature plan. Inspect `ReportsScreen.tsx`, `DashboardScreen.tsx`, workspace header, and repository read models.

**Prerequisite task files:** [001 - Report coverage and parameters](001-report-coverage-and-parameters.md); [001 - Category lifecycle](../../../completed/category-management/tasks/001-category-lifecycle.md); [001 - Split entry contract](../../../completed/split-transactions/tasks/001-split-entry-contract.md); [001 - Refund links and posting](../../../completed/refunds-corrections/tasks/001-refund-links-and-atomic-posting.md); [001 - Transfer persistence and rates](../../../completed/transfers-fees-fx/tasks/001-transfer-persistence-and-rates.md); [002 - Budget management and read model](../../../completed/budget-workflows/tasks/002-budget-management-and-read-model.md); [001 - Reconciliation service](../../../completed/reconciliation/tasks/001-reconciliation-service.md); [001 - Card ledger integration](../../../completed/basic-card-purchase-repayment/tasks/001-card-ledger-integration.md); [001 - Card statement contract](../../../completed/credit-card-statements-reminders/tasks/001-card-statement-contract.md).

## Outcomes and invariants
Add date/filter selectors, report detail/drilldown, summary labels, loading/empty/error states, accessible charts/tables, and currency context. No UI financial calculations.

## Verification and docs
Add mobile tests comparing displayed service results and filters. Run `pnpm --filter @expense/mobile test`, `pnpm --filter @expense/reporting test`, `pnpm typecheck`, and `pnpm lint`. Update report usage docs.

## Completion criteria
Users can select and inspect supported reports, and dashboard/report values are sourced from the same service.

