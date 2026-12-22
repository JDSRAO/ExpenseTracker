# Device lifecycle and bootstrap

**Status:** pending

**Plan:** [Multi-device deployment](../plan.md)

## Goal and scope
Define and implement device registration, snapshot bootstrap, local database migration, and revocation boundary.

## Dependencies and files to inspect
Depends on `authentication`, `cloud-synchronization`, and approved conflict contract. Inspect client identity, snapshot contract, backup/restore, and migration docs.

**Prerequisite task files:** [001 - Authentication decision](../../authentication/tasks/001-auth-provider-and-data-ownership-decision.md); [001 - Sync provider decision](../../cloud-synchronization/tasks/001-sync-provider-protocol-decision.md); [001 - Conflict state contract](../../conflict-resolution-ux/tasks/001-conflict-state-contract.md).

## Outcomes and invariants
Specify supported devices, device ID lifecycle, secure token storage, schema compatibility, bootstrap staging, offline access, and removal behavior. Never reset a local DB silently.

## Verification and docs
Add deterministic bootstrap/migration/re-enrollment tests and document recovery. Run
`pnpm --filter @expense/database test`, `pnpm --filter @expense/sync-contracts test`,
`pnpm --filter @expense/mobile test`, `pnpm test:accounting`, `pnpm typecheck`, `pnpm lint`, and
`pnpm build`.

## Completion criteria
An approved design preserves all stable IDs and provides recoverable migration/bootstrap failures.

