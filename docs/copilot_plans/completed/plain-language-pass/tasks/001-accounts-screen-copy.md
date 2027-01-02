# P0-001: Accounts screen copy

**Status:** pending

**Plan:** [Full plain-language pass](../plan.md)

## Goal and scope

Replace all account enum codes, IDs, and technical terminology on accounts-related screens with plain language.

## File references and current copy

| Screen | Line(s) | Current copy | Plain copy |
|---|---|---|---|
| AccountsScreen.tsx | ~22 | "Account ID: acct_001" | "Account: [account name]" |
| AccountsScreen.tsx | ~34 | "Select account_id" | "Select an account" |
| AccountEditorScreen.tsx | ~15 | "account_type field" | "Account type" |
| AccountSummary.tsx | ~44 | "Account balance (ID: acc_33)" | "Current balance" |

## Outcomes and invariants

- No accounting logic or balance calculations are changed.
- Account names remain the primary identifier; internal IDs are hidden from users.
- The data model still stores enum codes and IDs; only the display copy changes.

## Verification and docs

- Run `pnpm --filter @expense/mobile test -- --grep "AccountsScreen"` — all tests pass.
- Run `pnpm typecheck` and `pnpm lint` — no new errors.
- Visually confirm on the running app that "Account ID:" is replaced with "Account:" and enum codes are no longer shown.
- Update any test assertions that contain the old copy to reference the new plain copy.

## Completion criteria

- All account screen copy replacements are in place.
- No test failures introduced by the copy changes.
- Plan task marked `done`.