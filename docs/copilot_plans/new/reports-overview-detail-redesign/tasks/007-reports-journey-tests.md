**Status:** pending

# 007 - Add focused reports journey tests

[Back to plan](../plan.md)

## Prerequisites

- [004 - Implement category and account drilldowns](004-category-account-drilldowns.md)
- [005 - Consolidate filters and contextual exports](005-filters-contextual-exports.md)
- [006 - Add empty recovery and accessibility states](006-empty-recovery-accessibility.md)

## Goal

Verify the complete overview/detail/filter/export/back journey across existing reports fixtures.

## Files and packages to inspect

- [ReportsScreen.test.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.test.tsx)
- [App.navigation.test.tsx](../../../../../apps/mobile/src/App.navigation.test.tsx)
- [reporting tests](../../../../../packages/reporting/src/reporting.test.ts)
- [import-export tests](../../../../../packages/import-export/src/import-export.test.ts)

## Outcomes

- Cover overview-to-detail navigation.
- Cover detail-to-overview Back state preservation.
- Cover filter Apply/Cancel.
- Cover exact category/account values.
- Cover category/account-to-source-transaction navigation and filter preservation.
- Cover monthly insight rendering and its no-data state.
- Cover export success/cancellation/failure.
- Cover no-data and no-match states.

## Verification

- `pnpm --filter @expense/mobile test -- src/screens/ReportsScreen.test.tsx`
- `pnpm --filter @expense/mobile test -- src/App.navigation.test.tsx`
- `pnpm --filter @expense/reporting test`
- `pnpm --filter @expense/import-export test`
- `pnpm test:accounting`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- Focused tests pass for all primary journey paths.
- Existing report kinds remain behaviorally compatible.
- No accounting, migration, or export-format regression is introduced.
