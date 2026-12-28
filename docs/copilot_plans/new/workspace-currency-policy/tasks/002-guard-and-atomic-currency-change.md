# 002 - Guard and atomic currency change in the database

**Status:** pending

Plan: [workspace-currency-policy](../plan.md)

## Prerequisites

- [001 - Confirm policy and run go/no-go check](001-confirm-policy-and-go-no-go.md)

## Goal

Add one database operation that changes a workspace currency only when there are no financial records. It retags every account, updates the workspace, and writes an operation-log entry, all in one transaction.

## Scope

- `hasFinancialRecords(workspaceId)` in `@expense/database`, using the definition from task 001. The status query and the guard both call it.
- `changeWorkspaceCurrency(workspaceId, currency)`:
  - re-checks the guard inside the transaction
  - updates the workspace currency
  - retags all accounts, including opening-equity and FX accounts
  - writes operation-log entry `workspace.currency_changed` with old and new currency and the retagged account count
- Reuse the existing `updateWorkspace` path in `packages/database/src/repository.ts` (around line 841) where it fits. Do not duplicate it.
- Record known test fixtures that use cross-currency accounts (for example around `packages/database/src/__tests__/repository.test.ts:2316`) and update only the ones this change breaks.

## Files to inspect

- `packages/database/src/repository.ts` (around lines 187, 445, 733, 841, 3708)
- `packages/database/src/types.ts` (around line 263)
- `packages/database/src/__tests__/repository.test.ts`
- `docs/adrs/0004-multi-currency.md`

## Test first

Add failing tests in `packages/database/src/__tests__/repository.test.ts` before the implementation:

1. A workspace with no records changes currency, every account is retagged, and one operation-log entry exists.
2. A workspace with a budget is blocked. Nothing changes.
3. A workspace with an opening balance is blocked.
4. Race order: a record posted after the status check but before the write blocks the change (guard re-checked in the transaction).
5. Forced failure mid-transaction leaves no partial change.

Run and confirm the new tests fail for the stated reason:

```powershell
pnpm --filter @expense/database test
```

## Steps

1. Write the failing tests above.
2. Implement `hasFinancialRecords` and `changeWorkspaceCurrency` in the database package.
3. Make the single transaction re-check the guard before any write.
4. Re-run the database tests until they pass.
5. Run `pnpm --filter @expense/database typecheck` and `pnpm --filter @expense/database lint`.

## Completion criteria

- [ ] Failing tests were written first and then pass.
- [ ] Guard is the same function for status and write.
- [ ] Change is atomic and writes one operation-log entry.
- [ ] Known cross-currency test fixtures are updated and listed in the commit message.
- [ ] Database typecheck and lint pass.

## Verification

- `pnpm --filter @expense/database test` passes.
- `pnpm --filter @expense/ledger test` passes (ledger invariants unchanged).
