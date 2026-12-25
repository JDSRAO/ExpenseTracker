# 001 - Add account opening balance section

**Status:** pending

Plan: [Workspace settings redesign](../plan.md)

## Prerequisites

None. This task has no prerequisites.

## Goal

Add an opening-balance section to the account editor in edit mode, so users can set an opening balance without going through Workspace settings.

## Scope

- [AccountEditorScreen.tsx](../../../../../apps/mobile/src/screens/AccountEditorScreen.tsx): edit mode only, for ASSET and LIABILITY accounts.
- Reuse `validateOpeningBalance` from [accounts.ts](../../../../../apps/mobile/src/data/accounts.ts) and `repository.setOpeningBalance`.
- Load the workspace's active EQUITY accounts to decide whether the section is enabled.

## Behavior

- Amount is required and non-zero. Date is required.
- Disabled reasons, shown as text:
  - "Create one opening-equity account to record opening balances." when there is not exactly one active EQUITY account.
  - "Enter a non-zero amount." when the amount is zero or empty.
  - "Save or discard your changes first." when the account draft is dirty.
- Repository errors appear inline and do not clear the form.
- Money stays in `amountMinor` plus the currency scale. No floating-point math.

## Verification

- Add tests in [AccountEditorScreen.test.tsx](../../../../../apps/mobile/src/screens/AccountEditorScreen.test.tsx) for each disabled reason and for a successful save.
- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`

## Completion criteria

- AC-1 is met for the account editor.
- The section is hidden for non-asset and non-liability accounts.
- Tests and checks pass.
