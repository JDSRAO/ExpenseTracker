# 006 - Remove the account currency picker

**Status:** pending

Plan: [workspace-currency-policy](../plan.md)

## Prerequisites

- [003 - Expose currency change in the mobile repository](003-expose-currency-change-in-mobile-repository.md)

## Goal

New accounts use the workspace currency. The account editor no longer offers a currency choice.

## Scope

- `apps/mobile/src/screens/AccountEditorScreen.tsx`: remove the currency picker (around lines 364–371) and the lock logic (around line 383). Show the workspace currency as read-only text, so the user can see what the account will use.
- `apps/mobile/src/data/accounts.ts`: remove `ACCOUNT_CURRENCY_OPTIONS` (line 67) if nothing else uses it.
- Account create path uses the workspace currency. Existing accounts keep their stored currency.

## Files to inspect

- `apps/mobile/src/screens/AccountEditorScreen.tsx`
- `apps/mobile/src/data/accounts.ts`
- Account editor tests under `apps/mobile/src/screens/`

## Test first

Add failing tests:

1. The account editor has no currency picker.
2. A new account is created with the workspace currency.
3. The workspace currency is shown as read-only text.

Run and confirm failure:

```powershell
pnpm --filter @expense/mobile test
```

## Steps

1. Write the failing tests.
2. Remove the picker and the option constant if unused. Confirm with a search that nothing else imports it.
3. Make the tests pass.
4. Run `pnpm --filter @expense/mobile typecheck` and `pnpm --filter @expense/mobile lint`.

## Completion criteria

- [ ] Tests written first and then pass.
- [ ] No dead code left for `ACCOUNT_CURRENCY_OPTIONS`.
- [ ] Existing accounts are unchanged.

## Verification

- `pnpm --filter @expense/mobile test` passes.
- `pnpm --filter @expense/mobile lint` passes.
