**Status:** pending

# 001 - Define Staged Entry State

[Back to plan](../plan.md)

## Goal

Define explicit entry stages and transitions without changing finance validation or posting.

## Prerequisites

None.

## Files and packages to inspect

- [FastEntryScreen.tsx](../../../../../apps/mobile/src/screens/FastEntryScreen.tsx)
- [FastEntryScreen.test.tsx](../../../../../apps/mobile/src/screens/FastEntryScreen.test.tsx)
- [entryFormValidation.ts](../../../../../apps/mobile/src/screens/entryFormValidation.ts)
- [types.ts](../../../../../apps/mobile/src/data/types.ts)

## Outcomes

- Define capture, details, and review stages.
- Preserve current type, amount, merchant, date, category, account, split, card, transfer, and receipt
  state across transitions.
- Define invalid navigation behavior; users may not reach review with invalid required fields.
- Preserve repeat-draft initialization and draft discard behavior.
- Define whether a transfer keeps its existing preview or becomes part of the review stage.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`

## Completion criteria

- Stage transitions are deterministic and preserve draft state.
- Existing validation functions remain the authority for required fields.
- No accounting logic moves into React Native.
