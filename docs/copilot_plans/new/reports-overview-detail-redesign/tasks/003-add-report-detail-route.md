**Status:** pending

# 003 - Add report detail route

[Back to plan](../plan.md)

## Prerequisites

- [001 - Define report navigation and detail contract](001-report-navigation-contract.md)

## Goal

Add a focused native stack screen for report detail and remove the need to expand report output inside the landing list.

## Files and packages to inspect

- [App.tsx](../../../../../apps/mobile/src/App.tsx)
- [navigation types](../../../../../apps/mobile/src/navigation/types.ts)
- [ReportsScreen.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.tsx)

## Outcomes

- Register a ReportDetail stack route.
- Show report name, reporting currency, period, active-filter summary, chart, exact rows, and actions.
- Preserve Back behavior and platform-native stack navigation.
- Preserve report parameters across route entry and Back.

## Mockup mapping

Use [the report-detail wireframe](../assets/report-detail-wireframe.svg) as the visual reference:

- The detail header shows platform Back, report name, reporting currency, period, and active-filter count.
- The chart follows the report summary and has exact text rows beneath or beside it.
- XLSX and PDF export actions appear in the detail header/overflow position.
- Export actions do not appear on the overview or in the bottom tab bar.
- Category/account rows provide the next existing-detail or management action only when supported.

## Test-first change

Add navigation tests proving that each primary card opens ReportDetail with its kind and that Back returns to the overview without resetting period or filters.

## Verification

- `pnpm --filter @expense/mobile test -- src/App.navigation.test.tsx`
- `pnpm --filter @expense/mobile test -- src/screens/ReportsScreen.test.tsx`
- `pnpm --filter @expense/mobile typecheck`

## Completion criteria

- Detail route is native-stack owned and not embedded into a tab.
- No report kind resets selection or filters on route entry.
- Exact report values remain text-accessible.
