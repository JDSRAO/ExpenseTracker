# Conflict-resolution UX

**Status:** planned

## Goal and user value
Explain synchronization conflicts and guide safe resolution without losing financial history.

## Scope and exclusions
Include conflict categories, review/resolve/ retry/block states, correction-required flows, and user-facing explanations. Exclude changing server conflict policy.

## Current behavior and architecture
Sync contracts define `SyncConflict` and immutable-ledger dispositions; no mobile conflict screen exists. Build on approved sync protocol and operation responses.

## Flow, invariants, and risks
Show affected record, local/server revisions, reason, and safe next action; support manual review, retry, or append correction. Do not show last-write-wins for posted transactions. Risk: destructive resolution or confusing non-finance conflicts with ledger conflicts.

## Decisions and acceptance
Use provider protocol's entity-specific dispositions. Acceptance: every conflict has explicit state and safe path; immutable ledger changes are corrections only.

## Tasks and dependencies
1. [001 - Conflict state contract](tasks/001-conflict-state-contract.md) — depends on approved sync protocol; prerequisite task files: [001 - Sync provider decision](../cloud-synchronization/tasks/001-sync-provider-protocol-decision.md).
2. [002 - Conflict review UI](tasks/002-conflict-review-ui-and-tests.md) — depends on [001 - Conflict state contract](tasks/001-conflict-state-contract.md); prerequisite task files: [001 - Conflict state contract](tasks/001-conflict-state-contract.md), [002 - Provider adapter and atomic apply](../cloud-synchronization/tasks/002-provider-adapter-and-atomic-apply.md).


3. [003 - Complete and archive plan](tasks/003-complete-and-archive-plan.md) — final status audit and archive gate; depends on [001 - Conflict state contract](tasks/001-conflict-state-contract.md) and [002 - Conflict review UI](tasks/002-conflict-review-ui-and-tests.md).

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Every conflict has an explicit state and safe path; immutable ledger changes are corrections only. | [001 - Conflict state contract](tasks/001-conflict-state-contract.md); [002 - Conflict review UI](tasks/002-conflict-review-ui-and-tests.md) | Verification sections: [001 - Conflict state contract verification](tasks/001-conflict-state-contract.md#verification-and-docs); [002 - Conflict review UI verification](tasks/002-conflict-review-ui-and-tests.md#verification-and-docs). |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Acceptance criteria map to task files and their verification steps.
- [x] Task links resolve, dependencies agree, and the task graph is acyclic.
- [x] Risks and recovery concerns are visible; unresolved decisions remain explicit.
