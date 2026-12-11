# Multi-device validation

**Status:** pending

**Plan:** [Multi-device deployment](../plan.md)

## Goal and scope
Verify the approved cross-device lifecycle under realistic offline and retry conditions.

## Dependencies and files to inspect
Depends on `001-device-lifecycle-and-bootstrap-design` and conflict-resolution UX.

**Prerequisite task files:** [001 - Device lifecycle and bootstrap](001-device-lifecycle-and-bootstrap-design.md); [002 - Conflict review UI](../../conflict-resolution-ux/tasks/002-conflict-review-ui-and-tests.md).

## Outcomes and invariants
Test new-device bootstrap, concurrent local operations, reconnect, retry, duplicate delivery, account revocation, schema mismatch, and local-data retention. Keep posted journals immutable.

## Verification and docs
Use deterministic fake-server tests and documented supported-device smoke tests. Run `pnpm test`, `pnpm typecheck`, `pnpm lint`, and `pnpm build`.

## Completion criteria
Cross-device recovery and failure states are repeatable and do not duplicate or discard financial operations.

