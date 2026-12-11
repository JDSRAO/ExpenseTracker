# Refund and correction UI

**Status:** pending

**Plan:** [Refunds and corrections](../plan.md)

## Goal and scope
Add safe refund and correction actions to transaction detail/history.

## Dependencies and files to inspect
Depends on `001-refund-links-and-atomic-posting`. Inspect `apps/mobile/src/screens/TransactionDetailScreen.tsx`, entry validation, and refund report parameters.

**Prerequisite task files:** [001 - Refund links and posting](001-refund-links-and-atomic-posting.md).

## Outcomes and invariants
Show original amount, refunded-to-date, remaining amount, eligible splits/accounts, policy explanation, confirmation, and actionable error states. Make corrections clearly append-only; do not offer destructive deletion.

## Verification and docs
Add accessible mobile tests for full/partial refund and over-limit recovery. Run `pnpm --filter @expense/mobile test`, `pnpm --filter @expense/reporting test`, `pnpm test:accounting`, `pnpm typecheck`, and `pnpm lint`. Update refund guidance.

## Completion criteria
Users can safely refund/correct eligible posted activity and inspect original plus corrective history.

