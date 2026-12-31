**Status:** pending

# 003 - Fast Entry Motion

[Back to plan](../plan.md)

## Prerequisites

- [001 - Shared motion foundation](001-shared-motion-foundation.md)

## Goal

Improve the existing staged Fast Entry experience without changing the stage sequence or
transaction submission policy.

## Files and packages to inspect

- [FastEntryScreen.tsx](../../../../../apps/mobile/src/screens/FastEntryScreen.tsx)
- [FastEntryScreen.test.tsx](../../../../../apps/mobile/src/screens/FastEntryScreen.test.tsx)
- [entryForm.ts](../../../../../apps/mobile/src/screens/entryForm.ts)
- [entryFormValidation.ts](../../../../../apps/mobile/src/screens/entryFormValidation.ts)

## Outcomes

- Add cross-fade/shared-axis stage transitions while retaining Details, More details, Review, and
  existing Edit details behavior.
- Keep the amount visible and stable as a visual anchor.
- Animate validation and More details expansion in place.
- Improve saving-to-success feedback and preserve the existing toast and return behavior.
- Preserve receipt attachment, dirty-draft, split, transfer, and card workflows.

## Test-first

Update [FastEntryScreen.test.tsx](../../../../../apps/mobile/src/screens/FastEntryScreen.test.tsx) to
verify stage state, first-invalid-field behavior, busy/disabled behavior, dirty draft handling, and
reduce-motion fallbacks.

Before implementation, run:

- `pnpm --filter @expense/mobile test -- src/screens/FastEntryScreen.test.tsx`

## Verification

- `pnpm --filter @expense/mobile test -- src/screens/FastEntryScreen.test.tsx`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`
- `pnpm test:accounting` only if ledger, database, or transaction behavior is touched

## Completion criteria

- Existing transaction stages and submission policy remain unchanged.
- Invalid fields remain visible and reachable.
- Saving and success states remain screen-reader and reduce-motion friendly.
- No money value is counted or recalculated in UI code.
