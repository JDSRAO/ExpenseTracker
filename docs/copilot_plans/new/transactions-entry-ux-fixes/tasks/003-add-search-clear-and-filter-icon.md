# 003 - Add search clear and filter icon

**Status:** pending

## Goal

Move the clear action and the filter entry point into the search field. Show the active-filter count on the filter icon so users can see filters are customized without extra space.

## Prerequisites

- [002 - Add Field trailing slot](002-add-field-trailing-slot.md): the clear button and filter icon render in the `trailing` slot.

Main plan: [../plan.md](../plan.md)

## Scope

- [TransactionsScreen.tsx](../../../../../apps/mobile/src/screens/TransactionsScreen.tsx) around lines 211–237:
  - Pass a `trailing` node to the search `Field`. It contains a clear button (shown only when search text is non-empty, label "Clear search", clears the text and keeps focus) and a filter icon button.
  - The filter icon button opens the existing filter sheet. It shows a filled icon state and a count badge when filters are active, with the accessibility label "Filters, N active". With no active filters, the label is "Filters".
  - Remove the separate "Filters (n)" button from the row. Keep "Clear all" available; task 004 places it on the summary line.
- Count the active filters with the existing helpers in [transactionFilters.ts](../../../../../apps/mobile/src/screens/transactionFilters.ts). Do not add a second source of truth.
- Hit targets: 44×44 pt minimum for both controls.

## Invariants

- The filter query model and sheet behavior do not change. The badge count must match the number of filter groups that affect the query.
- Search remains live per keystroke. No debounce.
- No money arithmetic in the screen.

## Test-first step

Covered by [005](005-add-transactions-screen-tests.md). Before implementing, add the AC5 and AC6 tests to `TransactionsScreen.test.tsx` and run `pnpm --filter @expense/mobile test -- TransactionsScreen`. Confirm they fail for the stated reasons (no clear button, no "N active" label).

## Implementation

Make the changes in Scope, then run `pnpm --filter @expense/mobile test -- TransactionsScreen` until it passes.

## Verification

- `pnpm --filter @expense/mobile test -- TransactionsScreen` passes.
- `pnpm --filter @expense/mobile typecheck` passes.

## Completion criteria

- [ ] Clear button appears only when search text is present and clears it.
- [ ] Filter icon shows a filled state and count badge when filters are active.
- [ ] Accessible labels "Filters" and "Filters, N active" are correct.
- [ ] Separate "Filters (n)" button removed; "Clear all" still reachable.
- [ ] Both controls have 44×44 pt hit areas.
- [ ] Tests and typecheck pass.
- [ ] Status set to `done` in this file and in [../plan.md](../plan.md) when this task is complete.
