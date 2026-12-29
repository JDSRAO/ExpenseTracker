**Status:** pending

# 002 - Build Reports landing layout

[Back to plan](../plan.md)

## Goal

Implement the mockup's Reports landing layout using existing report data and shared UI patterns.

## Dependencies

- [001 - Update navigation contracts](001-update-navigation-contracts.md)

## Scope

Update [apps/mobile/src/screens/ReportsScreen.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.tsx).
Use existing theme tokens, `HeroSurface`, `LedgerGroup`, chart components, report filter state,
and export behavior.

## Outcomes

- The page shows a concise title, period/filter summary, Account tile, Category tile, and financial
  report rows.
- Account tile values are clearly identified as current balances or period spending.
- Category tile values use the existing Category report and selected period.
- Existing advanced report choices remain available.
- The old Accounts tab no longer remains the source of a duplicate account-spending chart.

## Test-first step

Update `apps/mobile/src/screens/ReportsScreen.test.tsx` with tests for:

- Account and Category tile labels.
- Tile navigation to Account analysis and Category report selection.
- Period/filter summary visibility.
- Existing advanced report and export behavior.

Run:

`pnpm --filter @expense/mobile test -- src/screens/ReportsScreen.test.tsx`

The tests should fail until the landing layout and tile navigation are implemented.

## Completion criteria

- The layout matches the approved hierarchy at phone widths.
- The tiles render exact report values and accessible labels.
- No mobile component performs money arithmetic or currency conversion.
- `pnpm --filter @expense/mobile test -- src/screens/ReportsScreen.test.tsx` passes.
- `pnpm --filter @expense/mobile typecheck` passes.
