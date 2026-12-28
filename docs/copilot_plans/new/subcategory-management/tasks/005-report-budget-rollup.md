# 005 - Aggregate reports and budgets

**Status:** pending

**Plan:** [Subcategory management](../plan.md)

## Goal

Roll parent report and budget totals across exact leaf postings without changing ledger postings.

## Dependencies

Depends on [001 - Define hierarchy contracts](001-hierarchy-contracts.md) and
[002 - Add default category seed](002-default-category-seed.md).

**Prerequisite task files:**
[001 - Define hierarchy contracts](001-hierarchy-contracts.md),
[002 - Add default category seed](002-default-category-seed.md).

## Scope

Update ledger/reporting package contracts and tests.

- Parent category report totals aggregate descendant leaf postings.
- Leaf detail remains available.
- Standalone leaves roll up as themselves.
- Parent budget scope includes descendant expense leaf postings.
- Leaf budget scope remains exact to that leaf.
- Preserve refund attribution, exact minor units, and existing budget period logic.
- Keep all calculations in ledger/reporting packages, not React Native.

## Test-first step

Update `packages/reporting/src/reporting.test.ts`, `packages/ledger/src/__tests__/accounting.test.ts`,
and focused budget tests with deterministic parent/child totals and exact-leaf totals.

Run before implementation:

`pnpm test:accounting`

The test is expected to fail because reports/budgets only use exact category IDs and no parent
roll-up contract exists.

## Implementation outcomes

- Shared hierarchy helpers define parent scope.
- Report and budget outputs remain exact integer minor-unit results.
- Existing journal postings remain unchanged.

## Verification and docs

- `pnpm --filter @expense/ledger test`
- `pnpm --filter @expense/reporting test`
- `pnpm test:accounting`
- `pnpm typecheck`
- `pnpm lint`
- Update `docs/report-definitions.md`, `docs/budget-guide.md`, and relevant ADRs.

## Completion criteria

- Parent totals equal descendant leaf postings exactly.
- Standalone and leaf budget scopes pass deterministic tests.
- Refund and split behavior remains unchanged.
