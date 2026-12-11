# Sync provider decision

**Status:** pending

**Plan:** [Cloud synchronization](../plan.md)

## Goal and scope
Approve server, protocol, authentication integration, cursor, retention, and schema-version behavior.

## Dependencies and files to inspect
Inspect `packages/sync-contracts`, `docs/future-sync.md`, operation log, and proposed durable queue plan.

**Prerequisite task files:** None (independent of other planned tasks); any external approval or policy gate remains as stated above.

## Outcomes and invariants
Define bootstrap, push/pull, acknowledgements, retry/idempotency, dependency order, tombstones, conflict errors, data residency/retention, and rollback/version handling. Obtain product/security approval before selecting provider.

## Verification and docs
Document protocol in an ADR and update sync contract docs. No live provider code in this task.

## Completion criteria
Approved protocol meets offline, privacy, idempotency, and immutable-ledger requirements.

