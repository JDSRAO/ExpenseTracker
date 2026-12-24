# 002 - Add transaction-type selector

**Status:** done

[Back to plan](../plan.md)

## Prerequisites

- [001 - Define type-switch state](001-define-type-switch-state.md)

## Goal

Add an accessible Transaction type dropdown for all supported transaction types.

## Scope

- Render Expense, Income, Transfer, Card purchase, and Card repayment in the dropdown.
- Default the dropdown to Expense.
- Reuse the existing accessible dropdown field and sheet primitives.
- Announce type changes and preserve the selected value.
- Keep card types directly selectable without a separate More sheet.

## Required behavior

- Selecting the active type again does not reset the draft.
- Selecting an incompatible type uses the state contract from task 001.
- The selected type remains visible after text scaling or narrow-screen layout changes.
- Selecting a card type preserves compatible common values until an incompatible card field is
  selected.
- The dropdown supports cancel and explicit selection.

## Tests

Use `apps/mobile/src/screens/FastEntryScreen.test.tsx` for dropdown and selection assertions.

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
