**Status:** pending

# 001 - Define Visual Roles

[Back to plan](../plan.md)

## Prerequisites

None.

## Goal

Turn the existing theme into semantic roles for hierarchy, surface elevation, and typography.

## Files and packages to inspect

- [theme.tsx](../../../../../packages/ui/src/theme.tsx)
- [components.tsx](../../../../../packages/ui/src/components.tsx)
- [App.tsx](../../../../../apps/mobile/src/App.tsx)
- [DashboardScreen.tsx](../../../../../apps/mobile/src/screens/DashboardScreen.tsx)
- [TransactionsScreen.tsx](../../../../../apps/mobile/src/screens/TransactionsScreen.tsx)
- [ReportsScreen.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.tsx)

## Outcomes

- Define separate roles for hero, supporting surface, grouped section, ledger row, and utility
  control.
- Preserve existing light/dark palette intent.
- Define deliberate spacing and typographic relationships rather than one uniform card rhythm.
- Document which role should be used for each content priority.
- Avoid adding decorative variants that have no task purpose.

## Verification

- `pnpm --filter @expense/ui typecheck`
- `pnpm --filter @expense/ui lint`
- `pnpm --filter @expense/ui test`

## Completion criteria

- Every proposed role has a clear use case.
- Theme usage remains type-safe and reusable.
- No money calculations or accounting behavior are introduced.
