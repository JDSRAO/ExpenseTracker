# Credit-card statements and reminders

**Status:** planned

## Goal and user value
Help users understand statement balances, due dates, minimum payments, interest, and fees.

## Scope and exclusions
Include card metadata, immutable statement snapshots, due/minimum calculation, interest/fee posting, local reminders, and history. Exclude remote notification services.

## Current behavior and architecture
Domain has a basic `CreditCard`; ledger builders support interest/fees; Phase 2 roadmap marks statement/reminder UX planned. Extend database schema additively and derive liability from postings.

## Flow, invariants, and risks
Set billing dates/limit/minimum policy, generate and review statement snapshot, show upcoming due and reminder state, record interest/fees as expenses. Handle month-end dates, schedule permissions, and denied notifications explicitly.

## Decisions and acceptance
No duplicate mutable card balance. Confirm reminder timing and statement snapshot semantics before implementation. Acceptance: old snapshots are immutable and all charges reconcile to linked liability.

## Tasks and dependencies
1. [001 - Card statement contract](tasks/001-card-statement-contract.md) — depends on basic card purchase/repayment; prerequisite task files: [002 - Card entry and history](../../completed/basic-card-purchase-repayment/tasks/002-card-entry-and-history.md).
2. [002 - Statement and reminder UX](tasks/002-statement-reminder-ux.md) — depends on [001 - Card statement contract](tasks/001-card-statement-contract.md) and approved reminder policy; prerequisite task files: [001 - Card statement contract](tasks/001-card-statement-contract.md).


3. [003 - Complete and archive plan](tasks/003-complete-and-archive-plan.md) — final status audit and archive gate; depends on [001 - Card statement contract](tasks/001-card-statement-contract.md) and [002 - Statement and reminder UX](tasks/002-statement-reminder-ux.md).

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Old statement snapshots are immutable and charges reconcile to linked liability. | [001 - Card statement contract](tasks/001-card-statement-contract.md); [002 - Statement and reminder UX](tasks/002-statement-reminder-ux.md) | Verification sections: [001 - Card statement contract verification](tasks/001-card-statement-contract.md#verification-and-docs); [002 - Statement and reminder UX verification](tasks/002-statement-reminder-ux.md#verification-and-docs). |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Acceptance criteria map to task files and their verification steps.
- [x] Task links resolve, dependencies agree, and the task graph is acyclic.
- [x] Risks and recovery concerns are visible; unresolved decisions remain explicit.
