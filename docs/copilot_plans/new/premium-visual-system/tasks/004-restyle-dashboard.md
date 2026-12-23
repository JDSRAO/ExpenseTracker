**Status:** pending

# 004 - Restyle Dashboard

[Back to plan](../plan.md)

## Prerequisites

- [002 - Audit affected surfaces](002-audit-affected-surfaces.md)
- [003 - Add shared UI primitives](003-add-shared-ui-primitives.md)

## Goal

Create one clear dashboard hierarchy while preserving its ledger-derived content and interactions.

## Files and packages to inspect

- [DashboardScreen.tsx](../../../../../apps/mobile/src/screens/DashboardScreen.tsx)
- [DashboardScreen.test.tsx](../../../../../apps/mobile/src/screens/DashboardScreen.test.tsx)
- [WorkspaceHeader.tsx](../../../../../apps/mobile/src/components/WorkspaceHeader.tsx)
- [components.tsx](../../../../../packages/ui/src/components.tsx)

## Outcomes

- Make one financial position the visual hero.
- Replace equal-weight metric cards with a compact supporting metric strip where appropriate.
- Use a grouped movement section and reduce redundant period/system copy.
- Preserve workspace switching, period controls, retry, empty, and transaction navigation behavior.
- Keep labels and money values sourced from existing repository/report adapters.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- The dashboard squint test identifies one primary value and a clear secondary/utility order.
- Existing dashboard tests pass or are updated only for intentional presentation changes.
- Loading, empty, error, and populated states remain usable.
