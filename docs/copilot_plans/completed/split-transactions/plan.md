# Split transactions

**Status:** completed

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
1. [001 - Split entry contract](tasks/001-split-entry-contract.md) — existing expense/income path; prerequisite task files: none (independent of other planned tasks); any external approval or policy gate remains as stated.
2. [002 - Split mobile flow](tasks/002-mobile-flow-and-invariant-tests.md) — depends on [001 - Split entry contract](tasks/001-split-entry-contract.md); prerequisite task files: [001 - Split entry contract](tasks/001-split-entry-contract.md).


3. [003 - Complete and archive plan](tasks/003-complete-and-archive-plan.md) — final status audit and archive gate; depends on [001 - Split entry contract](tasks/001-split-entry-contract.md) and [002 - Split mobile flow](tasks/002-mobile-flow-and-invariant-tests.md).

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Allocations sum exactly and are persisted with balanced journals atomically; reports use the same split facts. | [001 - Split entry contract](tasks/001-split-entry-contract.md); [002 - Split mobile flow](tasks/002-mobile-flow-and-invariant-tests.md) | Verification sections: [001 - Split entry contract verification](tasks/001-split-entry-contract.md#verification-and-docs); [002 - Split mobile flow verification](tasks/002-mobile-flow-and-invariant-tests.md#verification-and-docs). |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Acceptance criteria map to task files and their verification steps.
- [x] Task links resolve, dependencies agree, and the task graph is acyclic.
- [x] Risks and recovery concerns are visible; unresolved decisions remain explicit.
