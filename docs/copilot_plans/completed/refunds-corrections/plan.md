# Refunds and corrections

**Status:** completed

## Goal and user value
Let users correct or refund posted transactions while preserving traceable, immutable accounting history.

## Scope and exclusions
Include linked partial/full refunds, split allocation links, correction/replacement, refund policy, and mobile history. Exclude unrelated income transactions.

## Current behavior and architecture
`packages/ledger/src/builders.ts` provides refund and reversal/correction builders; domain includes `RefundRelation`. `TransactionDetailScreen.tsx` has no such controls. Reuse ledger and DB atomic writes.

## Flow, invariants, and risks
Start from the original transaction, show refundable remainder, require amount/category/account and confirmation, and explain policy. Never exceed original refundable value or mutate posted rows. Risk: card refunds after repayment require explicit destination behavior.

## Decisions and acceptance
Honor both documented report attribution policies. Before implementation, resolve exact card-credit/bank-deposit UX for settled purchases if current contracts do not cover it. Acceptance: refund is not income and budget/report results follow chosen policy.

## Tasks and dependencies
1. [001 - Refund links and posting](tasks/001-refund-links-and-atomic-posting.md) — depends on transaction history; split-specific path depends on split support; prerequisite task files: [001 - Split entry contract](../split-transactions/tasks/001-split-entry-contract.md).
2. [002 - Refund and correction UI](tasks/002-refund-correction-ui-and-verification.md) — depends on [001 - Refund links and posting](tasks/001-refund-links-and-atomic-posting.md); prerequisite task files: [001 - Refund links and posting](tasks/001-refund-links-and-atomic-posting.md).


3. [003 - Complete and archive plan](tasks/003-complete-and-archive-plan.md) — final status audit and archive gate; depends on [001 - Refund links and posting](tasks/001-refund-links-and-atomic-posting.md) and [002 - Refund and correction UI](tasks/002-refund-correction-ui-and-verification.md).

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Refunds are not income, and budget/report results follow the chosen policy. | [001 - Refund links and posting](tasks/001-refund-links-and-atomic-posting.md); [002 - Refund and correction UI](tasks/002-refund-correction-ui-and-verification.md) | Verification sections: [001 - Refund links and posting verification](tasks/001-refund-links-and-atomic-posting.md#verification-and-docs); [002 - Refund and correction UI verification](tasks/002-refund-correction-ui-and-verification.md#verification-and-docs). |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Acceptance criteria map to task files and their verification steps.
- [x] Task links resolve, dependencies agree, and the task graph is acyclic.
- [x] Risks and recovery concerns are visible; unresolved decisions remain explicit.
