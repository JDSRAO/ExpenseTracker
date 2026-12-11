# Reconciliation UI

**Status:** pending

**Plan:** [Account reconciliation](../plan.md)

## Goal and scope
Add a guided reconciliation flow with a clear difference and completion state.

## Dependencies and files to inspect
Depends on `001-reconciliation-service`. Inspect account screen, transaction activity, and shared confirmation/error components.

**Prerequisite task files:** [001 - Reconciliation service](001-reconciliation-service.md).

## Outcomes and invariants
Support account/date/balance entry, activity review, matched/unmatched states, explicit adjustment confirmation, recovery and accessible values. Explain negative/positive difference in plain language.

## Verification and docs
Add mobile tests for no activity, exact match, mismatch, cancellation, and failed save. Run `pnpm --filter @expense/mobile test`, `pnpm --filter @expense/database test`, `pnpm test:accounting`, `pnpm typecheck`, and `pnpm lint`. Update reconciliation guide.

## Completion criteria
User can complete/review reconciliation offline; no operation silently changes a posted journal.

