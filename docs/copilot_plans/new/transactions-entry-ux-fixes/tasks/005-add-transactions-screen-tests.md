# 005 - Add transactions screen tests

**Status:** pending

## Goal

Add focused regression tests for the search clear button, the filter icon state, and the applied filter summary.

## Prerequisites

- [003 - Add search clear and filter icon](003-add-search-clear-and-filter-icon.md)
- [004 - Add applied filter summary](004-add-applied-filter-summary.md)

Main plan: [../plan.md](../plan.md)

## Scope

- Create [TransactionsScreen.test.tsx](../../../../../apps/mobile/src/screens/TransactionsScreen.test.tsx). No test file exists for this screen yet. Use the mocking pattern from the existing [FastEntryScreen.test.tsx](../../../../../apps/mobile/src/screens/FastEntryScreen.test.tsx).
- Cover only the behavior this plan changes:
  - AC5: clear button appears with text, and tapping it clears the text.
  - AC6: filter icon label is "Filters" with no filters and "Filters, N active" with N filters.
  - AC7: summary is grouped by type, and "Clear all" resets the filters.

## Invariants

- Tests use fixtures and the existing query helpers. They do not restate the implementation.
- No test checks constants, styling, or framework behavior.

## Test-first step

Write these tests before task 003 and 004 are implemented, and confirm they fail for the stated reasons. In the final state they must pass.

## Verification

- `pnpm --filter @expense/mobile test -- TransactionsScreen` passes.
- `pnpm --filter @expense/mobile typecheck` passes.

## Completion criteria

- [ ] Tests cover AC5, AC6, and AC7 only.
- [ ] Each test fails before the change and passes after it.
- [ ] Tests and typecheck pass.
- [ ] Status set to `done` in this file and in [../plan.md](../plan.md) when this task is complete.
