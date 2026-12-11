# Refunds and corrections

**Status:** planned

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
1. `001-refund-links-and-atomic-posting` — depends on transaction history; split-specific path depends on split support.
2. `002-refund-correction-ui-and-verification` — depends on task 1.

