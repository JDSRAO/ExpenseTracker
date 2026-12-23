# Advanced reports and dashboard

**Status:** completed

## Goal and user value
Expose the repository's typed reports and useful drilldowns through a clear ledger-derived interface.

## Scope and exclusions
Include report selection, custom dates, workspace/account/category/payment filters, reporting currency, original/converted amounts, empty states, monthly/yearly comparisons, and richer dashboard analytics. Exclude new accounting formulas not approved in source docs.

## Current behavior and architecture
`packages/reporting/src/index.ts` contains ledger-derived report generators. Mobile `ReportsScreen.tsx`
exposes report-kind, date, account, category, and payment-mode filters and renders service rows.
`DashboardScreen.tsx` consumes repository read models and displays report filter context. The
dashboard and report surfaces reuse the same reporting service.

## Flow, invariants, and risks
Choose report/date/filter, inspect summary/detail, drill to source activity, and recover from empty/error states. Ensure filter summary/time are visible and accessible. Risk: UI introducing competing calculations or inconsistent filters.

## Decisions and acceptance
Keep all aggregation in reporting. Acceptance: dashboard/report totals match the same ledger fixtures and every report exposes its filter context and empty state.

## Tasks and dependencies
1. [001 - Report coverage and parameters](tasks/001-report-coverage-and-parameters.md) — requires the source features whose data the reports expose; every linked external prerequisite must be `done` before this task starts: [001 - Category lifecycle](../../completed/category-management/tasks/001-category-lifecycle.md), [001 - Split entry contract](../../completed/split-transactions/tasks/001-split-entry-contract.md), [001 - Refund links and posting](../../completed/refunds-corrections/tasks/001-refund-links-and-atomic-posting.md), [001 - Transfer persistence and rates](../../completed/transfers-fees-fx/tasks/001-transfer-persistence-and-rates.md), [002 - Budget management and read model](../../completed/budget-workflows/tasks/002-budget-management-and-read-model.md), [001 - Reconciliation service](../../completed/reconciliation/tasks/001-reconciliation-service.md), [001 - Card ledger integration](../../completed/basic-card-purchase-repayment/tasks/001-card-ledger-integration.md), [001 - Card statement contract](../../completed/credit-card-statements-reminders/tasks/001-card-statement-contract.md).
2. [002 - Report and dashboard UI](tasks/002-report-and-dashboard-ui.md) — depends on report contract coverage from task 001 and the same completed data sources; each external prerequisite must be `done` before UI work starts: [001 - Report coverage and parameters](tasks/001-report-coverage-and-parameters.md), [001 - Category lifecycle](../../completed/category-management/tasks/001-category-lifecycle.md), [001 - Split entry contract](../../completed/split-transactions/tasks/001-split-entry-contract.md), [001 - Refund links and posting](../../completed/refunds-corrections/tasks/001-refund-links-and-atomic-posting.md), [001 - Transfer persistence and rates](../../completed/transfers-fees-fx/tasks/001-transfer-persistence-and-rates.md), [002 - Budget management and read model](../../completed/budget-workflows/tasks/002-budget-management-and-read-model.md), [001 - Reconciliation service](../../completed/reconciliation/tasks/001-reconciliation-service.md), [001 - Card ledger integration](../../completed/basic-card-purchase-repayment/tasks/001-card-ledger-integration.md), [001 - Card statement contract](../../completed/credit-card-statements-reminders/tasks/001-card-statement-contract.md).
3. [003 - Complete and archive plan](tasks/003-complete-and-archive-plan.md) — final status audit and archive gate; depends on [001 - Report coverage and parameters](tasks/001-report-coverage-and-parameters.md) and [002 - Report and dashboard UI](tasks/002-report-and-dashboard-ui.md).


## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Dashboard/report totals match the same ledger fixtures and every report exposes its filter context and empty state. | [001 - Report coverage and parameters](tasks/001-report-coverage-and-parameters.md); [002 - Report and dashboard UI](tasks/002-report-and-dashboard-ui.md) | Verification sections: [001 - Report coverage and parameters verification](tasks/001-report-coverage-and-parameters.md#verification-and-docs); [002 - Report and dashboard UI verification](tasks/002-report-and-dashboard-ui.md#verification-and-docs). |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Acceptance criteria map to task files and their verification steps.
- [x] Task links resolve, dependencies agree, and the task graph is acyclic.
- [x] Risks and recovery concerns are visible; unresolved decisions remain explicit.
