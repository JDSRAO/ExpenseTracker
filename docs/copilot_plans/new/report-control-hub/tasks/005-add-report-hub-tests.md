**Status:** pending

# 005 - Add Report Hub Tests

[Back to plan](../plan.md)

## Dependencies

- [002 - Recompose report hub](002-recompose-report-hub.md)
- [003 - Simplify filter sheet](003-simplify-filter-sheet.md)
- [004 - Simplify report output and export](004-simplify-report-output-and-export.md)

## Goal

Cover report discovery, filter application, selected output, and export behavior deterministically.

## Files and packages to inspect

- [ReportsScreen.test.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.test.tsx)
- [ReportsScreen.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.tsx)
- Reporting package tests under [packages/reporting/src](../../../../../packages/reporting/src).

## Outcomes

- Test quick-report selection.
- Test More/advanced report access.
- Test filter draft, cancel, validation, and apply behavior.
- Test selected summary and no-data/error states.
- Test export progress, cancellation, and web/platform constraints.
- Assert active-filter count and period summary.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/reporting test`
- `pnpm test:accounting`

## Completion criteria

- Tests fail without the simplified hub behavior.
- Tests assert visible behavior rather than implementation-only constants.
- Existing export and reporting invariants remain covered.
