# 003 - Expose currency change in the mobile repository

**Status:** pending

Plan: [workspace-currency-policy](../plan.md)

## Prerequisites

- [002 - Guard and atomic currency change in the database](002-guard-and-atomic-currency-change.md)

## Goal

Expose the status query and the change operation through the mobile data layer, and let workspace creation accept a currency.

## Scope

- `getCurrencyChangeStatus(workspaceId)` returns `{ locked: boolean, financialRecordCount, blockingItems }`.
- `changeWorkspaceCurrency(workspaceId, currency)` wraps the database operation and returns a typed result or error.
- `createWorkspace` accepts a `reportingCurrency` input. It defaults to INR when omitted. `en-IN` and UTC stay as they are (Plan B replaces `locale`).
- Remove the hardcoded INR in `createWorkspace` only for the create path that takes input.

## Files to inspect

- `apps/mobile/src/data/sqliteRepository.ts` (lines 281, 439–440, 519–520)
- `apps/mobile/src/data/types.ts`
- `apps/mobile/src/data/sqliteRepository.test.ts` or the nearest existing mobile repository test (locate it in this task)

## Test first

Add failing tests in the mobile repository test file:

1. `createWorkspace` with `reportingCurrency: "USD"` stores USD. Without input it stores INR.
2. `getCurrencyChangeStatus` reports `locked: true` with a count when a budget exists.
3. `changeWorkspaceCurrency` returns a typed error when locked, and does not change the workspace.

Run and confirm failure:

```powershell
pnpm --filter @expense/mobile test
```

## Steps

1. Write the failing tests.
2. Add the input type and the two methods in the mobile repository.
3. Re-run the mobile tests until they pass.
4. Run `pnpm --filter @expense/mobile typecheck`.

## Completion criteria

- [ ] Tests written first and then pass.
- [ ] Mobile code calls the database operation; it does not implement the guard itself.
- [ ] No money calculation was added to the mobile layer.

## Verification

- `pnpm --filter @expense/mobile test` passes.
- `pnpm --filter @expense/mobile typecheck` passes.
