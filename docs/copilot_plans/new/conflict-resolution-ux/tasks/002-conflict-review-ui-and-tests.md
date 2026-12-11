# Conflict review UI

**Status:** pending

**Plan:** [Conflict-resolution UX](../plan.md)

## Goal and scope
Build user review and recovery screens for approved conflict states.

## Dependencies and files to inspect
Depends on `001-conflict-state-contract` and cloud sync adapter. Inspect mobile settings/navigation and accessible confirmation patterns.

**Prerequisite task files:** [001 - Conflict state contract](001-conflict-state-contract.md); [002 - Provider adapter and atomic apply](../../cloud-synchronization/tasks/002-provider-adapter-and-atomic-apply.md).

## Outcomes and invariants
Display conflict reason, affected entity, timestamps/revisions, available actions, progress, and failure recovery. Require confirmation for correction; never overwrite posted journals.

## Verification and docs
Add mobile tests for retry, review, correction, and blocked state. Run `pnpm --filter @expense/mobile test`, `pnpm --filter @expense/sync-contracts test`, `pnpm test:accounting`, `pnpm typecheck`, and `pnpm lint`.

## Completion criteria
Users can understand and resolve supported conflicts with auditable, ledger-safe outcomes.

