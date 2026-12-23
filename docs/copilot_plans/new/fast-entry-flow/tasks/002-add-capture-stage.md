**Status:** pending

# 002 - Add Capture Stage

[Back to plan](../plan.md)

## Dependencies

- [001 - Define staged entry state](001-define-staged-entry-state.md)

## Goal

Present type and amount before details, with a clear Continue action.

## Files and packages to inspect

- [FastEntryScreen.tsx](../../../../../apps/mobile/src/screens/FastEntryScreen.tsx)
- [entryForm.ts](../../../../../apps/mobile/src/screens/entryForm.ts)
- [money.ts](../../../../../apps/mobile/src/data/money.ts)
- [components.tsx](../../../../../packages/ui/src/components.tsx)

## Outcomes

- Show expense, income, transfer, card purchase, and card repayment choices in the capture stage.
- Make amount the primary capture target and retain workspace currency context.
- Continue only when amount/type state passes the relevant capture validation.
- Preserve repeat-draft type and amount values.
- Keep keyboard and text-scaling behavior usable.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/mobile lint`
- `pnpm typecheck`

## Completion criteria

- A common expense reaches details without seeing unrelated category or account controls first.
- Invalid or missing amount cannot open details.
- Existing exact-money parsing remains unchanged.
