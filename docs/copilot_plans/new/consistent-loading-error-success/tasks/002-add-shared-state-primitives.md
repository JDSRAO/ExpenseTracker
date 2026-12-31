**Status:** pending

# 002 - Add Shared State Primitives

[Back to plan](../plan.md)

## Prerequisites

- [001 - Define state contract](001-define-state-contract.md)

## Goal

Add reusable shared UI presentation primitives for the approved state contract.

## Files and packages to inspect

- [components.tsx](../../../../../packages/ui/src/components.tsx)
- [components.test.tsx](../../../../../packages/ui/src/components.test.tsx)
- [toast.tsx](../../../../../packages/ui/src/toast.tsx)
- [index.ts](../../../../../packages/ui/src/index.ts)

## Outcomes

- Add typed loading, empty, unavailable, and status primitives only if they remove repeated
  implementation.
- Keep existing `EmptyState`, `Button`, and `ToastProvider` behavior compatible.
- Preserve accessible names, live regions, busy states, and theme tokens.
- Keep UI components free of accounting and monetary calculations.

## Test-first

Update [components.test.tsx](../../../../../packages/ui/src/components.test.tsx) with focused cases
for loading, unavailable, retry, empty, busy, success, and partial-success presentations.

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

- Primitive APIs are typed and consistent with existing UI patterns.
- Existing component behavior and accessibility remain intact.
- No money calculations or repository recovery logic appear in shared UI components.
