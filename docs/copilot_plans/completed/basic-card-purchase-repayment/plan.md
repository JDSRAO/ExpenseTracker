# Basic card purchases and repayments

**Status:** completed

## Goal and user value
Record card purchases and repayments against a linked liability without charging expenses twice.

## Scope and exclusions
Include card-account selection, purchase/repayment entry, history, and basic outstanding/available credit. Exclude statements, due reminders, interest, and late-fee UI.

## Current behavior and architecture
Ledger builders support card purchase and repayment; domain has `CreditCard`. Mobile fast entry is income/expense only and no card workflow is present. Reuse `@expense/ledger` and SQLite repository; do not copy card balances.

## Flow, invariants, and risks
Purchases select expense allocations and linked liability; repayments select funding account and amount. Validate available card and supported outstanding limit. Risk: card/account relationship drift or duplicate expense on repayment.

## Decisions and acceptance
Card state derives from linked liability postings. Preserve partial repayment and correction semantics. Acceptance: purchase increases liability/expense; repayment reduces liability and is excluded from expense/budget.

## Tasks and dependencies
1. [001 - Card ledger integration](tasks/001-card-ledger-integration.md) — depends on account management; prerequisite task files: [001 - Account lifecycle](../../completed/account-management/tasks/001-account-lifecycle.md).
2. [002 - Card entry and history](tasks/002-card-entry-and-history.md) — depends on [001 - Card ledger integration](tasks/001-card-ledger-integration.md); prerequisite task files: [001 - Card ledger integration](tasks/001-card-ledger-integration.md).


3. [003 - Complete and archive plan](tasks/003-complete-and-archive-plan.md) — final status audit and archive gate; depends on [001 - Card ledger integration](tasks/001-card-ledger-integration.md) and [002 - Card entry and history](tasks/002-card-entry-and-history.md).

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Purchases increase liability/expense; repayments reduce liability and are excluded from expense/budget. | [001 - Card ledger integration](tasks/001-card-ledger-integration.md); [002 - Card entry and history](tasks/002-card-entry-and-history.md) | Verification sections: [001 - Card ledger integration verification](tasks/001-card-ledger-integration.md#verification-and-docs); [002 - Card entry and history verification](tasks/002-card-entry-and-history.md#verification-and-docs). |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Acceptance criteria map to task files and their verification steps.
- [x] Task links resolve, dependencies agree, and the task graph is acyclic.
- [x] Risks and recovery concerns are visible; unresolved decisions remain explicit.
