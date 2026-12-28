# 007 - Verify hierarchy workflows

**Status:** pending

**Plan:** [Subcategory management](../plan.md)

## Goal

Run end-to-end verification across hierarchy, entry, reporting, import, accessibility, and finance invariants.

## Dependencies

Depends on [003 - Rebuild category management UI](003-category-management-ui.md),
[004 - Apply exact leaves to entry](004-entry-leaf-selection.md),
[005 - Aggregate reports and budgets](005-report-budget-rollup.md), and
[006 - Update import, export, and backup](006-import-export-backup.md).

**Prerequisite task files:**
[003 - Rebuild category management UI](003-category-management-ui.md),
[004 - Apply exact leaves to entry](004-entry-leaf-selection.md),
[005 - Aggregate reports and budgets](005-report-budget-rollup.md),
[006 - Update import, export, and backup](006-import-export-backup.md).

## Scope

Verify each acceptance criterion and relevant recovery state.

## Verification

- `pnpm test:accounting`
- `pnpm --filter @expense/database test`
- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/reporting test`
- `pnpm --filter @expense/import-export test`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`

Review:

- category create/edit/archive/reparent;
- exact-leaf entry/split/card/fee/repeat/recurring/correction;
- parent report and budget totals;
- CSV mapping and restore;
- loading, empty, retry, stale-selection, and save-failure states;
- narrow layouts, dynamic text, screen-reader labels, and keyboard/device behavior.

## Completion criteria

- All focused and accounting checks pass.
- Every acceptance criterion is demonstrated by an executable or device-reviewed result.
- No UI-side money or accounting calculation was added.
- Blocking accessibility or usability defects are resolved or recorded before completion.
