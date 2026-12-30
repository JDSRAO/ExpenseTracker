# 003 - Implement compound funding command

**Status:** pending

**Plan:** [Savings Goal Funding](../plan.md)

**Prerequisites:**

- [001 - Define funding contracts](001-funding-contracts.md)
- [002 - Add funding schema and persistence](002-funding-schema-and-persistence.md)

## Goal

Implement one atomic compound funding command for existing-funds allocation, income funding, and
same-currency transfer funding.

## Scope

Inspect [ledger builders](../../../../../packages/ledger/src/builders.ts), [database posting](../../../../../packages/database/src/repository.ts),
and [accounting tests](../../../../../packages/ledger/src/__tests__/accounting.test.ts).

The command must run in one `withTransactionAsync` scope and:

1. revalidate the goal and linked account;
2. recheck shared allocations against a fresh ledger-derived balance;
3. build or validate the income or transfer journal;
4. validate target and available earmark limits;
5. post journal, transaction, and funding event;
6. update or insert the goal allocation;
7. append operation-log records;
8. return the complete result or roll back every change.

Allocation-only funding must not call a ledger posting builder or insert a journal.

## Invariants

- Same-currency transfer source/destination differ and remain in the same workspace.
- Income destinations and transfer destinations are active asset accounts.
- Funding amount is exact and positive.
- Compound target and allocation calculations use destination-account currency.
- Retry key and payload determine no duplicate or conflicting result.
- Posted entries remain immutable and can only be corrected through reversal/replacement.
- Existing shortfalls remain visible and do not block unrelated goal edits.

## Test-first step

Add deterministic database and ledger tests for allocation-only, income, transfer, insufficient
capacity, insufficient source balance, retry, conflicting retry, and rollback.

Run before implementation:

```powershell
pnpm test:accounting
pnpm --filter @expense/database test
```

The tests must fail because the compound command and funding event contracts do not exist.

## Verification

- `pnpm test:accounting`
- `pnpm --filter @expense/database test`
- `pnpm --filter @expense/ledger test`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- Every compound success commits journal, transaction, allocation, event, and operation history once.
- Every validation or posting failure rolls back all rows.
- Retry returns the original result or rejects a conflicting payload.
- A correction remains append-only and does not rewrite historical funding.

