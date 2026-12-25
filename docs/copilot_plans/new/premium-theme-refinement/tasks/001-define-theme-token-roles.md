**Status:** pending

# 001 - Define Theme Token Roles

[Back to plan](../plan.md)

## Prerequisites

None.

## Goal

Define a complete, contrast-aware light/dark theme contract for surfaces, text, actions,
highlights, and semantic states.

## Files and packages to inspect

- [theme.tsx](../../../../../packages/ui/src/theme.tsx)
- [visualRoles.ts](../../../../../packages/ui/src/visualRoles.ts)
- [app.json](../../../../../apps/mobile/app.json)
- [App.tsx](../../../../../apps/mobile/src/App.tsx)

## Outcomes

- Confirm exact shared token names and values.
- Define green as the light-mode primary action color.
- Define champagne gold as a highlight token rather than a replacement for semantic colors.
- Define text-on-primary and text-on-highlight tokens.
- Record contrast constraints and 44pt/48dp touch-target boundaries.
- Do not introduce any finance or ledger behavior.

## Verification

- `pnpm --filter @expense/ui typecheck`
- `pnpm --filter @expense/ui lint`
- `pnpm --filter @expense/ui test`

## Completion criteria

- Every new or changed role has a concrete light/dark value or explicit derivation.
- Gold is not assigned as a success, warning, or danger state.
- The contract is type-safe and reusable across mobile surfaces.
