# Repeat past transactions

**Status:** completed

## Goal and user value

Reduce repeated entry for common income and expenses without creating scheduled transactions or changing posted history.

## Scope and exclusions

Allow users to start a new income or expense from an existing eligible transaction. Prefill an editable Fast Entry form, use today's local financial date, and save only after explicit review and confirmation. Preserve split values and notes where valid.

Exclude transfers, card purchases and repayments, refunds, adjustments, corrections, automatic posting, recurring rules, and durable templates.

## Assumptions and open questions

- Only income and expense transactions are eligible in the first version.
- Repeated transactions are new transactions with fresh IDs and idempotency keys.
- If a referenced account, category, or payment mode is unavailable, the form requires a valid replacement or clearly explains why repeating is unavailable.
- The user can edit every prefilled value before saving.

## Current behavior and source of truth

Transaction details and Fast Entry are implemented in `apps/mobile/src/screens/TransactionDetailScreen.tsx`, `apps/mobile/src/screens/FastEntryScreen.tsx`, and `apps/mobile/src/data/sqliteRepository.ts`. Entry validation and split contracts are in `apps/mobile/src/screens/entryFormValidation.ts` and `apps/mobile/src/data/types.ts`. There is no repeat action or durable transaction-template entity.

## Proposed architecture and data flow

The transaction-detail action requests a validated repeat draft from the existing repository/view boundary and navigates to Fast Entry with that draft. UI fields remain editable; submission uses the existing `addTransaction` path and normal ledger builders. Do not copy journal IDs, transaction IDs, timestamps, source IDs, correlation IDs, or idempotency keys. No database migration or accounting-rule change is expected.

## End-to-end flow and states

1. The user opens an eligible income/expense detail and selects **Use as a starting point**.
2. Fast Entry opens with the original description, amount, splits, and still-valid category/account/payment selections; the financial date is today's local date.
3. Missing or archived selections are identified inline and must be replaced. An ineligible type has no action and a clear reason if reached through a stale route.
4. The user may edit or cancel without changing the original.
5. Only a successful, explicit save creates a new transaction; storage and validation failures remain visible with a retry/edit path.

## Risks and verification

Protect against duplicate-history confusion by labeling the flow as a new entry and requiring confirmation through the normal save action. Test split preservation, stale selections, fresh identity/idempotency, cancellation, repeat-save behavior, and exact-money validation. Keep the UI free of monetary calculations.

## Ordered tasks and dependencies

1. [001 - Define repeat-draft contract](tasks/001-repeat-draft-contract.md) — no external prerequisite; define eligibility and a deterministic mapping to a fresh editable draft.
2. [002 - Add repeat action and Fast Entry handoff](tasks/002-repeat-action-and-entry-handoff.md) — depends on task 001 because the screen must consume its validated draft.
3. [003 - Complete and archive plan](tasks/003-complete-and-archive-plan.md) — depends on tasks 001 and 002; status and verification gate.

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Only income and expense transactions can seed a repeat draft. | [001](tasks/001-repeat-draft-contract.md), [002](tasks/002-repeat-action-and-entry-handoff.md) | Focused mobile tests reject other transaction types. |
| AC-02: A repeat produces an editable new entry with a local-today date and fresh identity. | [001](tasks/001-repeat-draft-contract.md), [002](tasks/002-repeat-action-and-entry-handoff.md) | Tests assert fields, date, IDs/idempotency, and unchanged source transaction. |
| AC-03: Invalid or stale selections and save failures are visible and recoverable. | [002](tasks/002-repeat-action-and-entry-handoff.md) | Mobile tests cover unavailable options, cancel, validation, and persistence failure. |
