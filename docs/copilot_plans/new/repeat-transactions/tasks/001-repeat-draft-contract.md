# 001 - Define repeat-draft contract

**Status:** pending

Plan: [Repeat past transactions](../plan.md)

## Goal and scope

Define and test the transformation from an eligible saved income/expense transaction into a new editable entry draft. Do not persist a repeat-template entity or change ledger behavior.

## Prerequisites and verified files

No prerequisites. Inspect `apps/mobile/src/data/types.ts`, `apps/mobile/src/data/sqliteRepository.ts`, `apps/mobile/src/screens/entryForm.ts`, and `apps/mobile/src/screens/entryFormValidation.ts`.

## Outcomes and invariants

- Allow only income and expense source records.
- Return user-editable business fields only; omit all durable, journal, source/correlation, and idempotency identifiers.
- Set the financial date from local calendar components for the current date.
- Preserve valid split allocations exactly; do not use floating-point money.
- Represent stale/archived options explicitly so the UI can request replacements.

## Tests and documentation

Add deterministic tests for eligible/ineligible types, split and note preservation, new-date mapping, and absent identifiers. Run `pnpm --filter @expense/mobile test`, `pnpm typecheck`, and `pnpm lint`. Update transaction-entry documentation only if a user-facing contract is added.

## Completion criteria

The typed repeat-draft contract has focused tests and cannot mutate or resubmit the source transaction.
