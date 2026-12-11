# Measure and optimize

**Status:** pending

## Goal and scope
Profile approved workloads and fix only demonstrated hot paths.

## Dependencies and files to inspect
Depends on `001-workload-and-target-decision`.

## Outcomes and invariants
Measure query plans, indexes, memory, imports, and reports; optimize with ledger-equivalence tests. Do not introduce mutable balance authority or silent database reset.

## Verification and docs
Run the approved benchmark plus relevant package tests, `pnpm typecheck`, and `pnpm lint`; record before/after results. Update schema docs for index changes.

## Completion criteria
Targets pass on documented conditions and all accounting/data integrity tests remain green.

