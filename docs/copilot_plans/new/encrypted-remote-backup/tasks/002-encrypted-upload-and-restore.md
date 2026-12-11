# Encrypted remote backup

**Status:** pending

## Goal and scope
Implement remote encrypted backup and staged restore using the approved design.

## Dependencies and files to inspect
Blocked until `001-backup-threat-model-and-key-decision` is approved; coordinate authentication and remote provider decisions.

## Outcomes and invariants
Encrypt before upload if required by approved design; authenticate/integrity-check, version schema, support cancellation/retry, and restore only after validation in staging. Preserve current data on any failure.

## Verification and docs
Test tampering, wrong key, interrupted upload/download, incompatibility, and failed restore. Run package/mobile tests, `pnpm typecheck`, `pnpm lint`, and `pnpm build`. Update backup/privacy docs.

## Completion criteria
Security-reviewed remote backup/restore meets approved threat model and never replaces active data with invalid content.

