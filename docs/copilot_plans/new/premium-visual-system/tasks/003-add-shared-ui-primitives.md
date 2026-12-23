**Status:** pending

# 003 - Add Shared UI Primitives

[Back to plan](../plan.md)

## Prerequisites

- [001 - Define visual roles](001-define-visual-roles.md)

## Goal

Add reusable shared primitives only for patterns that genuinely repeat across mobile screens.

## Files and packages to inspect

- [components.tsx](../../../../../packages/ui/src/components.tsx)
- [theme.tsx](../../../../../packages/ui/src/theme.tsx)
- [index.ts](../../../../../packages/ui/src/index.ts)
- Existing shared component tests under [packages/ui/src](../../../../../packages/ui/src).

## Outcomes

- Add or refine primitives for hero/feature surfaces, section headers, metric strips, and grouped
  ledger rows only if justified by the audit.
- Keep existing `Card`, `Row`, `EmptyState`, `Field`, `Button`, and dropdown behavior compatible.
- Preserve accessibility labels and reduced-motion behavior.
- Avoid wrappers that add nested containers without semantic value.
- Keep UI components free of accounting or monetary calculations.

## Verification

- `pnpm --filter @expense/ui typecheck`
- `pnpm --filter @expense/ui lint`
- `pnpm --filter @expense/ui test`
- `pnpm typecheck`

## Completion criteria

- Primitive APIs are typed and consistent with existing shared UI patterns.
- Existing component behavior and accessibility remain intact.
- No money calculations appear in React Native or shared UI code.
