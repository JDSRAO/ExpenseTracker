# Transfers, fees, and foreign currency

**Status:** completed

## Goal and user value
Move funds between accounts accurately, including explicit cross-currency exchange and separately recorded transfer fees.

## Scope and exclusions
Include guided transfer UI, same/cross-currency validation, fee entry, persistence, history, and reports. Exclude automatic rate providers.

## Current behavior and architecture
`packages/ledger/src/builders.ts` has transfer-batch construction; repository persistence supports journal batches. Mobile entry currently offers income/expense. Reuse the builder, `@expense/database`, and reporting contracts.

## Flow, invariants, and risks
Select distinct source/destination accounts; require explicit destination amount/rate for different currencies; collect a separate optional fee; confirm before one atomic write. Use exact rational rates/minor units. Risk: unbalanced FX or fee posted outside the batch.

## Decisions and acceptance
Use approved documented rounding/FX accounts from accounting rules; never fetch or invent rates. Acceptance: transfer excluded from income/expense, fee included as expense, and any failed/retried operation is atomic/idempotent.

## Tasks and dependencies
1. [001 - Transfer persistence and rates](tasks/001-transfer-persistence-and-rates.md) — depends on account availability; prerequisite task files: [001 - Account lifecycle](../../completed/account-management/tasks/001-account-lifecycle.md).
2. [002 - Transfer UI](tasks/002-transfer-ui-and-validation.md) — depends on [001 - Transfer persistence and rates](tasks/001-transfer-persistence-and-rates.md); prerequisite task files: [001 - Transfer persistence and rates](tasks/001-transfer-persistence-and-rates.md).


3. [003 - Complete and archive plan](tasks/003-complete-and-archive-plan.md) — final status audit and archive gate; depends on [001 - Transfer persistence and rates](tasks/001-transfer-persistence-and-rates.md) and [002 - Transfer UI](tasks/002-transfer-ui-and-validation.md).

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Transfers are excluded from income/expense, fees are expenses, and failed/retried operations are atomic and idempotent. | [001 - Transfer persistence and rates](tasks/001-transfer-persistence-and-rates.md); [002 - Transfer UI](tasks/002-transfer-ui-and-validation.md) | Verification sections: [001 - Transfer persistence and rates verification](tasks/001-transfer-persistence-and-rates.md#verification-and-docs); [002 - Transfer UI verification](tasks/002-transfer-ui-and-validation.md#verification-and-docs). |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Acceptance criteria map to task files and their verification steps.
- [x] Task links resolve, dependencies agree, and the task graph is acyclic.
- [x] Risks and recovery concerns are visible; unresolved decisions remain explicit.
