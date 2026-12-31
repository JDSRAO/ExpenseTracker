**Status:** pending

# 006 - Goals and Focal Success

[Back to plan](../plan.md)

## Prerequisites

- [001 - Shared motion foundation](001-shared-motion-foundation.md)
- [003 - Fast Entry motion](003-fast-entry-motion.md)

## Goal

Improve goal tab/allocation continuity and provide one restrained transaction-success focal moment.

## Files and packages to inspect

- [GoalsScreen.tsx](../../../../../apps/mobile/src/screens/GoalsScreen.tsx)
- [GoalsScreen.test.tsx](../../../../../apps/mobile/src/screens/GoalsScreen.test.tsx)
- [FastEntryScreen.tsx](../../../../../apps/mobile/src/screens/FastEntryScreen.tsx)
- [FastEntryScreen.test.tsx](../../../../../apps/mobile/src/screens/FastEntryScreen.test.tsx)
- [toast.tsx](../../../../../packages/ui/src/toast.tsx)

## Outcomes

- Cross-fade Savings/Debt tab content.
- Animate only allocation bars that receive a reported value update.
- Preserve shared-account capacity labels and shortfall states.
- Add one success confirmation tied to a successful immutable journal post.
- Keep the exact amount and destination sourced from existing transaction data.
- Avoid celebration loops or effects for routine progress.

## Test-first

Update goal and Fast Entry tests to verify tab state, allocation state, success posting behavior,
and reduce-motion fallback.

Before implementation, run:

- `pnpm --filter @expense/mobile test -- src/screens/GoalsScreen.test.tsx src/screens/FastEntryScreen.test.tsx`

## Verification

- `pnpm --filter @expense/mobile test -- src/screens/GoalsScreen.test.tsx src/screens/FastEntryScreen.test.tsx`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`
- `pnpm test:accounting` if posting or goal behavior is touched

## Completion criteria

- Goal progress remains exact and uses existing derived values.
- Success confirmation occurs only after a successful save.
- Failed or interrupted posting never shows success.
- Reduced-motion users receive a clear final state without spatial movement.
