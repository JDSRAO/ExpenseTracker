# Conflict state contract

**Status:** pending

## Goal and scope
Map each conflict reason/disposition to actionable UI states and durable resolution metadata.

## Dependencies and files to inspect
Depends on `cloud-synchronization` protocol decision. Inspect `packages/sync-contracts/src/index.ts`, sync tests, and accounting rules.

## Outcomes and invariants
Define retries, manual review, correction required, blocked dependencies, tombstone conflicts, and resolution audit. Preserve server/local payload references required for review.

## Verification and docs
Add contract tests for every disposition and document safe transitions. Run `pnpm --filter @expense/sync-contracts test`, `pnpm typecheck`, and `pnpm lint`.

## Completion criteria
No conflict has an ambiguous or success-shaped fallback; ledger conflict routes to correction.

