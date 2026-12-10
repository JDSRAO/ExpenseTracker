# Future sync protocol

The domain remains network-free. `SyncAdapter` exposes `bootstrap`, `push`, and `pull` against an
operation-level cursor. Each operation has a globally stable entity ID, operation ID, client ID,
revision, dependencies, idempotency key, optional tombstone, schema version, and conflict metadata.

The recommended server protocol is server-authoritative and idempotency-keyed. It accepts an
ordered batch, returns acknowledged operations plus rejections/conflicts, and permits bootstrap by
validated snapshot plus cursor. Posted accounting data is never overwritten using last-write-wins:
clients submit corrections that append reversal/replacement journals, while the server preserves
the original operation. Non-financial preference fields may use explicit field-level resolution.

The MVP registers `DisabledSyncAdapter`. It deterministically reports that synchronization is
disabled and performs no network I/O. Tests use the same interfaces with an in-memory mock.
