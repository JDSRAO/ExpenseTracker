# Provider adapter and atomic apply

**Status:** pending

## Goal and scope
Implement selected remote adapter and atomically apply pulled operations.

## Dependencies and files to inspect
Depends on `001-sync-provider-protocol-decision`, durable local queue, and conflict contract/UX. Inspect package boundaries and approved security controls.

## Outcomes and invariants
Use stable IDs/keys, ordered dependency batches, cursor resume, typed failures, transactional apply, and correction-only semantics for posted ledger records. No networking in domain.

## Verification and docs
Test duplicates, retries, missing dependencies, schema mismatch, conflict and offline recovery against a deterministic fake server; run `pnpm --filter @expense/sync-contracts test`, database tests, `pnpm typecheck`, `pnpm lint`, and `pnpm build`.

## Completion criteria
Provider integration is opt-in, resumable, observable, and cannot overwrite immutable accounting entries.

