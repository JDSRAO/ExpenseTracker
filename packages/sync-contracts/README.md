# Sync protocol boundary

The MVP uses `DisabledSyncAdapter`; no package performs a network request. Applications append an
operation before local commit acknowledgement and keep it in the pending queue until a server
acknowledges its idempotency key.

The intended provider contract is server-authoritative and operation-level:

1. Bootstrap a workspace with `snapshot`.
2. Push `SyncOperation` values in dependency order using globally stable operation and entity IDs.
3. Retry transport failures without changing operation IDs or idempotency keys.
4. Pull the server operation feed by opaque cursor and apply it atomically.
5. Block locally when a conflict is returned.

Posted journal entries, batches, postings, transactions, and splits are immutable. A collision on
any of these entities returns `CORRECTION_REQUIRED`; the replacement must be a reversal/correction
operation, never an overwrite based on timestamps. Non-ledger mutable records may request manual
review on a revision mismatch. Tombstones retain entity identity and revision metadata.

`InMemorySyncAdapter` and `InMemorySyncQueue` are deterministic reference implementations for tests
and do not imply cloud availability.
