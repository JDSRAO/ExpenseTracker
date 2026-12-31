**Status:** pending

# 001 - Shared Motion Foundation

[Back to plan](../plan.md)

## Goal

Create the shared timing, easing, press, reveal, and Reduce Motion primitives used across all
affected screens.

## Dependencies

- None.

## Files and packages to inspect

- [components.tsx](../../../../../packages/ui/src/components.tsx)
- [theme.tsx](../../../../../packages/ui/src/theme.tsx)
- [components.test.tsx](../../../../../packages/ui/src/components.test.tsx)
- [index.ts](../../../../../packages/ui/src/index.ts)

## Outcomes

- Add typed shared duration and easing constants.
- Centralize Reduce Motion detection without changing existing accessible content.
- Refine shared `Card`, `Button`, and `FloatingActionButton` feedback around the approved timing.
- Keep money, ledger, database, and navigation logic outside the UI primitives.
- Preserve native-driver transform/opacity behavior and avoid layout-property animation.

## Test-first

Update [components.test.tsx](../../../../../packages/ui/src/components.test.tsx) to verify shared
press, busy, reduce-motion, and card entrance behavior.

Before implementation, run:

- `pnpm --filter @expense/ui test`

Record the expected failure only after it demonstrates the missing primitive or behavior.

## Verification

- `pnpm --filter @expense/ui test`
- `pnpm --filter @expense/ui typecheck`
- `pnpm --filter @expense/ui lint`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- Shared constants and helpers are exported through `@expense/ui`.
- Existing components remain accessible and text-scalable.
- Reduced-motion behavior keeps meaningful state feedback.
- No animation dependency or financial calculation is introduced.
