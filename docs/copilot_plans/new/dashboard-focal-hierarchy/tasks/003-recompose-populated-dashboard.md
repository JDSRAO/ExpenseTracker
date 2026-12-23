**Status:** pending

# 003 - Recompose Populated Dashboard

[Back to plan](../plan.md)

## Dependencies

- [001 - Audit dashboard hierarchy](001-audit-dashboard-hierarchy.md)
- [002 - Add dashboard primitives](002-add-dashboard-primitives.md)

## Goal

Apply the approved hierarchy to the populated dashboard.

## Files and packages to inspect

- [DashboardScreen.tsx](../../../../../apps/mobile/src/screens/DashboardScreen.tsx)
- [DashboardScreen.test.tsx](../../../../../apps/mobile/src/screens/DashboardScreen.test.tsx)
- [WorkspaceHeader.tsx](../../../../../apps/mobile/src/components/WorkspaceHeader.tsx)
- [TransactionRow.tsx](../../../../../apps/mobile/src/components/TransactionRow.tsx)

## Outcomes

- Present one primary available-to-spend or remaining-budget hero.
- Render income, spending, and net-cash-flow as a compact supporting strip.
- Make period and workspace context compact and secondary.
- Simplify monthly movement and net-worth/balance sections.
- Preserve recent-transaction navigation and floating add behavior.
- Render only repository-derived labels and values.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- The populated dashboard has one clear focal surface.
- Existing period, workspace, recent transaction, and add interactions remain unchanged.
- Existing text assertions pass or are updated only for intentional presentation changes.
