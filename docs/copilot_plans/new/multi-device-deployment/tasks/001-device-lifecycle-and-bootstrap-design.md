# Device lifecycle and bootstrap

**Status:** pending

## Goal and scope
Define and implement device registration, snapshot bootstrap, local database migration, and revocation boundary.

## Dependencies and files to inspect
Depends on `authentication`, `cloud-synchronization`, and approved conflict contract. Inspect client identity, snapshot contract, backup/restore, and migration docs.

## Outcomes and invariants
Specify supported devices, device ID lifecycle, secure token storage, schema compatibility, bootstrap staging, offline access, and removal behavior. Never reset a local DB silently.

## Verification and docs
Add deterministic bootstrap/migration/re-enrollment tests and document recovery. Run database/sync/mobile tests, `pnpm typecheck`, `pnpm lint`, and `pnpm build`.

## Completion criteria
An approved design preserves all stable IDs and provides recoverable migration/bootstrap failures.

