**Status:** pending

# 002 - Build reports overview

[Back to plan](../plan.md)

## Prerequisites

- [001 - Define report navigation and detail contract](001-report-navigation-contract.md)

## Goal

Recompose the Reports landing screen as a monthly snapshot plus a clear report-card library.

## Files and packages to inspect

- [ReportsScreen.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.tsx)
- [WorkspaceHeader.tsx](../../../../../apps/mobile/src/components/WorkspaceHeader.tsx)
- [shared UI package](../../../../../packages/ui/src)

## Outcomes

- Add exact reporting-currency net cash flow, income, and spending snapshot values.
- Add primary cards for Cash Flow, Categories, and Accounts.
- Add concise ledger-derived monthly insights.
- Add View all for Budgets, Statements, and lower-frequency or advanced report kinds.
- Keep period/filter summary visible.
- Remove dense report-kind chips from the landing hierarchy.
- Keep export actions out of the overview.

## Mockup mapping

Use [the monthly overview wireframe](../assets/reports-overview-wireframe.svg) as the visual reference:

- Workspace/header context remains compact above the monthly snapshot.
- The snapshot is led by exact reporting-currency net cash flow.
- Income and spending are equal supporting metrics.
- Cash Flow is the largest or visually strongest primary entry.
- Categories and Accounts use the prominent two-column card tier.
- Budgets and Statements are omitted from the initial card grid.
- View all is a text action for Budgets, Statements, and advanced reports.
- Insights are factual and reporting-derived, such as the highest spending category or source account.

## Test-first change

Update `ReportsScreen.test.tsx` to require that the overview renders its snapshot and primary cards and that each card navigates to the matching detail kind.

Focused test command:

- `pnpm --filter @expense/mobile test -- src/screens/ReportsScreen.test.tsx`

## Verification

- `pnpm --filter @expense/mobile test -- src/screens/ReportsScreen.test.tsx`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`

## Completion criteria

- Snapshot copy is exact and never says “left,” “under pace,” or forecast language.
- The overview has no separate Export tab or repeated export controls on every card.
- Dynamic Type and narrow-width layouts remain usable.
