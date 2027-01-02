# P0-004: Data-layer display strings

**Status:** pending

**Plan:** [Full plain-language pass](../plan.md)

## Goal and scope

Remove raw IDs, enum codes, and ISO dates from data-layer display strings across detail and summary screens.

## File references and current copy

| Screen | Line(s) | Current copy | Plain copy |
|---|---|---|---|
| TransactionDetailScreen.tsx | ~67 | "Posting ID: posting_77" | "Entry details" |
| TransactionDetailScreen.tsx | ~92 | "Journal ID: jr_3321" | "Transaction details" |
| GoalDetailScreen.tsx | ~33 | "Goal allocation ID: goal_12" | "Savings goal" |
| ReconciliationScreen.tsx | ~55 | "Workspace ID: ws_01" | "Workspace" |
| AccountsScreen.tsx | ~77 | "Record ID: rec_88" | "Entry" |

## Outcomes and invariants

- No ledger, repository, or database behavior is changed.
- Internal durable IDs remain in the data model; only the user-facing display changes.
- Screens still function correctly; only the visible copy changes.

## Verification and docs

- Run `pnpm --filter @expense/mobile test -- --grep "TransactionDetailScreen"` — all tests pass.
- Run `pnpm --filter @expense/mobile test -- --grep "GoalDetailScreen"` — all tests pass.
- Run `pnpm typecheck` and `pnpm lint` — no new errors.
- Visually confirm on the running app that raw IDs and enum codes are not displayed to users.

## Completion criteria

- All data-layer display string replacements are in place.
- No test failures introduced by the copy changes.
- Plan task marked `done`.