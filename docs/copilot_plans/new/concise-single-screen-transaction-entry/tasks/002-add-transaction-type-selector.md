# 002 - Add transaction-type selector

**Status:** pending

[Back to plan](../plan.md)

## Prerequisites

- [001 - Define type-switch state](001-define-type-switch-state.md)

## Goal

Add an accessible top type strip and explicit card-type selection sheet.

## Scope

- Render Expense, Income, Transfer, and More as 48dp-or-larger controls.
- Add Card purchase and Card repayment to the More sheet.
- Replace More with the selected card label after card selection.
- Support tapping without relying on swipe.
- Support deliberate horizontal swipe only between Expense, Income, and Transfer.
- Avoid swipe handling where it conflicts with field pickers or horizontal scrolling.
- Announce type changes and selected state.

## Required behavior

- Selecting the active type again does not reset the draft.
- Selecting an incompatible type uses the state contract from task 001.
- The selected type remains visible after text scaling or narrow-screen layout changes.
- More selection preserves any existing common-type values until an incompatible card field is
  selected.
- Card selection sheet supports cancel and explicit selection.

## Tests

Use `apps/mobile/src/screens/FastEntryScreen.test.tsx` for top-control and selection assertions.

Run:

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test:accounting`

## Completion criteria

- All five transaction types are reachable.
- Top controls expose accessible names, roles, values, and selected state.
- Swipe and tap are both handled where specified.
- Type sheet cancel/selection behavior is tested.
