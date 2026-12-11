# Budget workflows

**Status:** planned

## Goal and user value
Create and manage budgets with clear actual, remaining, warning, exceeded, and rollover information.

## Scope and exclusions
Include durable budget schema/repository, overall/category budgets, monthly/weekly/yearly/custom periods, rollover, thresholds, refund policy, and mobile management. Exclude predictive budgeting.

## Current behavior and architecture
Domain and ledger packages include `Budget` and calculation functions; roadmap marks workflow stubbed and mobile screen says editing is omitted. Database schema/backup must be checked for missing budget persistence.

## Flow, invariants, and risks
Create/edit/archive with amount/currency/period/category; show ledger-derived actual and remaining; explain thresholds and rollover. Exact amounts only. Risk: incorrect inclusion of repayments/transfers or refund attribution.

## Decisions and acceptance
Use documented refund policy choices and preserve stable period boundaries. Acceptance: totals include expense splits/refunds only and match reports.

## Tasks and dependencies
1. `001-budget-storage-and-period-contract` — depends on category/split/refund semantics.
2. `002-budget-management-and-read-model` — depends on task 1.

