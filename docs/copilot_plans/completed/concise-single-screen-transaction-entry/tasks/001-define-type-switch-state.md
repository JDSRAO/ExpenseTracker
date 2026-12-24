# 001 - Define type-switch state

**Status:** done

[Back to plan](../plan.md)

## Goal

Define a testable state contract for tap, swipe, and More-sheet transaction-type changes before
changing the Fast Entry layout.

## Prerequisites

No prerequisites.

## Verified files and packages

- `apps/mobile/src/screens/FastEntryScreen.tsx`
- `apps/mobile/src/screens/entryFormValidation.ts`
- `apps/mobile/src/screens/FastEntryScreen.test.tsx`
- `apps/mobile/src/data/types.ts`

## Scope

- Map existing expense, income, transfer, card-purchase, and card-repayment values to a UI type
  selector.
- Specify which values survive dropdown changes among Expense, Income, Transfer, Card purchase, and
  Card repayment.
- Specify which category, split, card, funding, transfer, exchange, and fee values reset.
- Preserve repeat-draft restoration and unavailable-selection messaging.
- Keep gesture state separate from posting and validation state.

## Outcomes and invariants

- Type changes are explicit and deterministic.
- Amount, date, merchant, note, and pending receipts remain unless the user cancels/discards.
- Category and split state resets appropriately for income/expense/transfer/card changes.
- Transfer fields reset when leaving Transfer.
- Card and funding fields reset when leaving card types.
- No UI code calculates money or infers account/currency meaning.

## Tests

Add focused Fast Entry tests for:

- Expense to Income category compatibility.
- Income or Expense to Transfer reset behavior.
- Card and transfer state isolation.
- Compatible value preservation.
- Repeat-draft unavailable selections after a type switch.

Run:

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test:accounting`

## Completion criteria

- The state contract is implemented or documented without changing ledger behavior.
- Focused tests cover every incompatible reset.
- `pnpm --filter @expense/mobile test` passes.
- Required workspace verification passes.
