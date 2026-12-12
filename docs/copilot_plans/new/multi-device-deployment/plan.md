# Multi-device deployment

**Status:** planned

## Goal and user value
Allow one user to use the same personal finance data safely across multiple devices.

## Scope and exclusions
Include device identity, bootstrap, migrations, offline queue, sync lifecycle, recovery, and support diagnostics. Exclude shared workspace access.

## Current behavior and architecture
App uses device-local SQLite/client identity; no remote sync or multi-device deployment exists. Build only on approved auth, cloud sync, and conflict plans.

## Flow, invariants, and risks
Sign in on a new device, validate/bootstrap snapshot, sync queued operations, handle offline/retry/conflict, and support device removal. Risk: duplicate IDs, stale schema, data loss on reset, or exposing another user's data.

## Decisions and acceptance
Supported device count/platform and device revocation policy require approval. Acceptance: device enrollment/removal preserves stable IDs and all financial records remain auditable.

## Tasks and dependencies
1. [001 - Device lifecycle and bootstrap](tasks/001-device-lifecycle-and-bootstrap-design.md) — depends on auth and sync decisions; prerequisite task files: [001 - Authentication decision](../authentication/tasks/001-auth-provider-and-data-ownership-decision.md), [001 - Sync provider decision](../cloud-synchronization/tasks/001-sync-provider-protocol-decision.md), [001 - Conflict state contract](../conflict-resolution-ux/tasks/001-conflict-state-contract.md).
2. [002 - Multi-device validation](tasks/002-multi-device-validation.md) — depends on [001 - Device lifecycle and bootstrap](tasks/001-device-lifecycle-and-bootstrap-design.md) and conflict UX; prerequisite task files: [001 - Device lifecycle and bootstrap](tasks/001-device-lifecycle-and-bootstrap-design.md), [002 - Conflict review UI](../conflict-resolution-ux/tasks/002-conflict-review-ui-and-tests.md).


3. [003 - Complete and archive plan](tasks/003-complete-and-archive-plan.md) — final status audit and archive gate; depends on [001 - Device lifecycle and bootstrap](tasks/001-device-lifecycle-and-bootstrap-design.md) and [002 - Multi-device validation](tasks/002-multi-device-validation.md).

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Device enrollment/removal preserves stable IDs and all financial records remain auditable. | [001 - Device lifecycle and bootstrap](tasks/001-device-lifecycle-and-bootstrap-design.md); [002 - Multi-device validation](tasks/002-multi-device-validation.md) | Verification sections: [001 - Device lifecycle and bootstrap verification](tasks/001-device-lifecycle-and-bootstrap-design.md#verification-and-docs); [002 - Multi-device validation verification](tasks/002-multi-device-validation.md#verification-and-docs). |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Acceptance criteria map to task files and their verification steps.
- [x] Task links resolve, dependencies agree, and the task graph is acyclic.
- [x] Risks and recovery concerns are visible; unresolved decisions remain explicit.
