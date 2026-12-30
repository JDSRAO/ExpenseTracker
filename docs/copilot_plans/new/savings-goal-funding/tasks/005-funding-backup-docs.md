# 005 - Update backup, reports, and documentation

**Status:** pending

**Plan:** [Savings Goal Funding](../plan.md)

**Prerequisites:**

- [002 - Add funding schema and persistence](002-funding-schema-and-persistence.md)
- [003 - Implement compound funding command](003-compound-funding-command.md)

## Goal

Make funding history and atomic goal operations restorable, reportable, and documented.

## Scope

Inspect backup validation, the data dictionary, schema guide, accounting rules, and report/read
model boundaries.

Add funding events to backup snapshots and restore validation. Validate:

- goal/account/workspace relationships;
- transaction and journal links;
- exact amount/currency/scale;
- idempotency uniqueness;
- correction relationships;
- timestamps and archive state;
- no duplicate or broken allocation link.

Update ADR/documentation to state that goal allocation is planning metadata and compound funding
posts normal journal activity only when explicitly chosen.

Document chart scope and reporting boundaries:

- Goals tab charts are derived from ledger balances and planning allocations.
- Funding-history bars distinguish real income and transfer journals from allocation-only events.
- Shared-account bars show active allocations, unallocated ledger capacity, and shortfalls.
- The MVP Reports screen does not add workspace-wide goal analytics.
- No chart promises an outcome or derives a forecast from an optional target date.

## Test-first step

Add backup restore tests for present funding events, absent older snapshot funding collections,
broken references, and duplicate idempotency keys.

Run before implementation:

```powershell
pnpm --filter @expense/database test
```

The new tests must fail until funding events are included and validated in backup contracts.

## Verification

- `pnpm --filter @expense/database test`
- `pnpm test:accounting`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- Schema 14/older snapshots restore according to their documented funding-event absence.
- Restored funding events reference valid durable records.
- Data dictionary, schema guide, accounting rules, and relevant ADR reflect the new behavior.
- The roadmap is not changed in this task.

