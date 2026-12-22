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
1. [001 - Budget storage and period contract](tasks/001-budget-storage-and-period-contract.md) — depends on established category lifecycle, split allocation, and refund attribution; each external task must be `done` before budget storage work starts: [001 - Category lifecycle](../../completed/category-management/tasks/001-category-lifecycle.md), [001 - Split entry contract](../../completed/split-transactions/tasks/001-split-entry-contract.md), [001 - Refund links and posting](../../completed/refunds-corrections/tasks/001-refund-links-and-atomic-posting.md).
2. [002 - Budget management and read model](tasks/002-budget-management-and-read-model.md) — depends on [001 - Budget storage and period contract](tasks/001-budget-storage-and-period-contract.md); prerequisite task files: [001 - Budget storage and period contract](tasks/001-budget-storage-and-period-contract.md).


3. [003 - Complete and archive plan](tasks/003-complete-and-archive-plan.md) — final status audit and archive gate; depends on [001 - Budget storage and period contract](tasks/001-budget-storage-and-period-contract.md) and [002 - Budget management and read model](tasks/002-budget-management-and-read-model.md).

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Budget totals include expense splits/refunds only and match reports. | [001 - Budget storage and period contract](tasks/001-budget-storage-and-period-contract.md); [002 - Budget management and read model](tasks/002-budget-management-and-read-model.md) | Verification sections: [001 - Budget storage and period contract verification](tasks/001-budget-storage-and-period-contract.md#verification-and-docs); [002 - Budget management and read model verification](tasks/002-budget-management-and-read-model.md#verification-and-docs). |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Acceptance criteria map to task files and their verification steps.
- [x] Task links resolve, dependencies agree, and the task graph is acyclic.
- [x] Risks and recovery concerns are visible; unresolved decisions remain explicit.
