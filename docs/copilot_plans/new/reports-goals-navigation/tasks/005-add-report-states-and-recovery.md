**Status:** pending

# 005 - Add report states and recovery

[Back to plan](../plan.md)

## Goal

Make all new analysis surfaces resilient across loading, empty, error, export, and workspace cases.

## Dependencies

- [002 - Build Reports landing layout](002-build-reports-landing-layout.md)
- [003 - Build Account analysis screen](003-build-account-analysis-screen.md)
- [004 - Link report management actions](004-link-report-management-actions.md)

## Scope

Reuse existing repository recovery classifications and report export behavior.

## Outcomes

- Loading, empty, requires-data, unavailable, retry, and export states are explicit.
- Workspace changes reset stale filters, selected segments, and export state.
- Archived accounts/categories remain historically visible and are clearly labeled.
- Export controls are disabled only for a stated missing-data or export reason.
- No UI control implies live synchronization or network availability.

## Test-first step

Add focused cases to Reports and Account analysis tests.

Run:

`pnpm --filter @expense/mobile test -- src/screens/ReportsScreen.test.tsx src/screens/AccountAnalysisScreen.test.tsx`

The tests should fail until state and recovery behavior is implemented.

## Completion criteria

- Recovery actions work and don't alter report choices unnecessarily.
- Workspace switch cannot show stale workspace values.
- Archived states are understandable.
- Export behavior remains unchanged and honest.
- Focused tests pass.
