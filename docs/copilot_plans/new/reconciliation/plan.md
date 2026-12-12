# Account reconciliation

**Status:** planned

## Goal and user value
Help users compare a statement balance with ledger activity and resolve differences without hiding history.

## Scope and exclusions
Include statement date/balance, activity matching, reconciliation state, and approved adjustments. Exclude bank connectivity and automatic statement import.

## Current behavior and architecture
Domain defines `Reconciliation`; account balances/activity are available from ledger/database. No reconciliation workflow is present in the roadmap implementation. Add durable schema and UI around ledger-derived account activity.

## Flow, invariants, and risks
Choose account/date, enter statement balance, review included activity/difference, confirm matched state, and optionally create explicit correcting entry. Provide undo/reopen policy and useful mismatch errors.

## Decisions and acceptance
Never alter or delete posted entries to force a match. Resolve whether reconciled status is reversible and how adjustments are represented. Acceptance: ledger balance and statement difference are reproducible.

## Tasks and dependencies
1. [001 - Reconciliation service](tasks/001-reconciliation-service.md) — depends on account activity/balance; prerequisite task files: [001 - Account lifecycle](../../completed/account-management/tasks/001-account-lifecycle.md).
2. [002 - Reconciliation UI](tasks/002-reconciliation-ui-and-tests.md) — depends on [001 - Reconciliation service](tasks/001-reconciliation-service.md); prerequisite task files: [001 - Reconciliation service](tasks/001-reconciliation-service.md).


3. [003 - Complete and archive plan](tasks/003-complete-and-archive-plan.md) — final status audit and archive gate; depends on [001 - Reconciliation service](tasks/001-reconciliation-service.md) and [002 - Reconciliation UI](tasks/002-reconciliation-ui-and-tests.md).

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Ledger balance and statement difference are reproducible. | [001 - Reconciliation service](tasks/001-reconciliation-service.md); [002 - Reconciliation UI](tasks/002-reconciliation-ui-and-tests.md) | Verification sections: [001 - Reconciliation service verification](tasks/001-reconciliation-service.md#verification-and-docs); [002 - Reconciliation UI verification](tasks/002-reconciliation-ui-and-tests.md#verification-and-docs). |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Acceptance criteria map to task files and their verification steps.
- [x] Task links resolve, dependencies agree, and the task graph is acyclic.
- [x] Risks and recovery concerns are visible; unresolved decisions remain explicit.
