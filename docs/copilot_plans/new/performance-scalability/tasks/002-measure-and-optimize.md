# Measure and optimize

**Status:** pending

**Plan:** [Performance and scalability](../plan.md)

## Goal and scope
Profile approved workloads and fix only demonstrated hot paths.

## Dependencies and files to inspect
Depends on `001-workload-and-target-decision`.

**Prerequisite task files:** [001 - Workload and target decision](001-workload-and-target-decision.md).

## Outcomes and invariants
Measure query plans, indexes, memory, imports, and reports; optimize with ledger-equivalence tests. Do not introduce mutable balance authority or silent database reset.

## Verification and docs
Run the approved benchmark and the focused suites for the measured surfaces:
`pnpm --filter @expense/database test`, `pnpm --filter @expense/ledger test`,
`pnpm --filter @expense/reporting test`, and `pnpm --filter @expense/import-export test`.
If an accounting behavior or migration changes, also run `pnpm test:accounting`. Run
`pnpm typecheck` and `pnpm lint`; record before/after results. Update schema docs for index changes.

## Completion criteria
Targets pass on documented conditions and all accounting/data integrity tests remain green.

