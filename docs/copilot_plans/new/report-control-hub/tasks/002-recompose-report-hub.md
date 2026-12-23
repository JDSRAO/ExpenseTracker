**Status:** pending

# 002 - Recompose Report Hub

[Back to plan](../plan.md)

## Dependencies

- [001 - Define report hierarchy](001-define-report-hierarchy.md)

## Goal

Replace the report-kind control matrix with a compact report hub.

## Files and packages to inspect

- [ReportsScreen.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.tsx)
- [ReportsScreen.test.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.test.tsx)
- [components.tsx](../../../../../packages/ui/src/components.tsx)

## Outcomes

- Add a compact active-period/filter summary.
- Show quick reports in a small, scannable layout.
- Collapse or disclose less-frequent report kinds.
- Lead into one selected report summary.
- Preserve workspace switching and report retry behavior.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- The full 15-report matrix is not visible on the landing screen.
- A quick report can be selected in one tap.
- Existing report kinds remain reachable.
