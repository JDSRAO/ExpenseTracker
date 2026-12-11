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
1. `001-device-lifecycle-and-bootstrap-design` — depends on auth and sync decisions.
2. `002-multi-device-validation` — depends on task 1 and conflict UX.

