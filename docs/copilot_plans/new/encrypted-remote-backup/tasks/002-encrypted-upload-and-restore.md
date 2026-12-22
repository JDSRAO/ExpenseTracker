# Encrypted remote backup

**Status:** pending

**Plan:** [Encrypted remote backup](../plan.md)

## Goal and scope
Implement remote encrypted backup and staged restore using the approved design.

## Dependencies and files to inspect
Blocked until `001-backup-threat-model-and-key-decision` is approved; coordinate authentication and remote provider decisions.

**Prerequisite task files:** [001 - Backup threat model and key decision](001-backup-threat-model-and-key-decision.md); [001 - Authentication decision](../../authentication/tasks/001-auth-provider-and-data-ownership-decision.md); [001 - Sync provider decision](../../cloud-synchronization/tasks/001-sync-provider-protocol-decision.md).

## Outcomes and invariants
Encrypt before upload if required by approved design; authenticate/integrity-check, version schema, support cancellation/retry, and restore only after validation in staging. Preserve current data on any failure.

## Verification and docs
Test tampering, wrong key, interrupted upload/download, incompatibility, and failed restore. Run
`pnpm --filter @expense/database test`, `pnpm --filter @expense/mobile test`,
`pnpm test:accounting`, `pnpm test`, `pnpm typecheck`, `pnpm lint`, and `pnpm build`. The workspace
test command also covers tests in any approved new adapter package. Update backup/privacy docs.

## Completion criteria
Security-reviewed remote backup/restore meets approved threat model and never replaces active data with invalid content.

