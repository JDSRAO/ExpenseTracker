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
1. `001-conflict-state-contract` — depends on approved sync protocol.
2. `002-conflict-review-ui-and-tests` — depends on task 1.

