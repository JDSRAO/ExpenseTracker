# 004 - Add applied filter summary

**Status:** pending

## Goal

Replace the applied-filter chip row with a single line that groups active filters by type, so users can tell a category from an account and the summary uses less vertical space.

## Prerequisites

- [003 - Add search clear and filter icon](003-add-search-clear-and-filter-icon.md): the "Clear all" placement and the filter entry point are settled there.

Main plan: [../plan.md](../plan.md)

## Scope

- [TransactionsScreen.tsx](../../../../../apps/mobile/src/screens/TransactionsScreen.tsx) `AppliedFilterChips` around lines 755–800: replace the chip row with a one-line summary, for example "Type: Expense · Category: Food +1 · Account: Cash".
- Group and order by type using the same labels as the filter sheet sections (Transaction types, Categories, Account, Direction, date).
- Truncate the line with ellipsis. Do not wrap into multiple rows.
- Keep "Clear all" on the same line. Keep the existing per-filter remove action reachable (for example, through the summary item or the sheet).
- Expose the full, untruncated filter text to screen readers, for example through the accessibility label.

## Invariants

- The summary reads from the same filter state that drives the query. It does not compute its own filter result.
- The empty-results state is unchanged.

## Test-first step

Covered by [005](005-add-transactions-screen-tests.md). Before implementing, add the AC7 tests to `TransactionsScreen.test.tsx` and run `pnpm --filter @expense/mobile test -- TransactionsScreen`. Confirm they fail for the stated reasons (no type labels, no single-line summary).

## Implementation

Make the changes in Scope, then rerun the same command until it passes.

## Verification

- `pnpm --filter @expense/mobile test -- TransactionsScreen` passes.
- `pnpm --filter @expense/mobile typecheck` passes.
- Manual check on a device or simulator with long category and account names: the summary stays on one line, and the full text is available to screen readers.

## Completion criteria

- [ ] Chip row replaced by a one-line, type-grouped summary.
- [ ] Each segment shows its type label.
- [ ] "Clear all" works from the summary line.
- [ ] Long values truncate without wrapping; full text is in the accessibility label.
- [ ] Tests and typecheck pass.
- [ ] Status set to `done` in this file and in [../plan.md](../plan.md) when this task is complete.
