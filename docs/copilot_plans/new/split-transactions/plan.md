# Split transactions

**Status:** planned

## Goal and user value
Allocate one expense or income transaction across multiple compatible categories without losing one-action traceability.

## Scope and exclusions
Include multi-allocation UI, atomic transaction/journal persistence, validation, and report allocation. Exclude transfer splits and mixed income/expense allocations.

## Current behavior and architecture
`packages/ledger/src/builders.ts` accepts category allocations and `packages/domain/src/models.ts` defines `TransactionSplit`; mobile entry currently creates one split. Extend existing service paths rather than calculate amounts in React Native.

## Flow, invariants, and risks
Allow add/remove allocation rows, show remaining amount, reject zero/negative/mixed-type/non-exact totals, and preserve loading/error/confirmation states. Exact integer minor units only. Risk: rounding or partial persistence.

## Decisions and acceptance
Use the transaction currency and existing exact-money validators. Acceptance: allocations sum exactly and are persisted with balanced journals atomically; reports use the same split facts.

## Tasks and dependencies
1. `001-split-entry-contract` — existing expense/income path.
2. `002-mobile-flow-and-invariant-tests` — depends on task 1.

