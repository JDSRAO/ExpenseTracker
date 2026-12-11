# Transfers, fees, and foreign currency

**Status:** planned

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
1. `001-transfer-persistence-and-rates` — depends on account availability.
2. `002-transfer-ui-and-validation` — depends on task 1.

