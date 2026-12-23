**Status:** completed

# Report Control Hub

## Goal

Simplify the reports screen by separating report discovery, active filters, selected report output,
and export actions into clear native flows.

## User value

Users can reach a common report in one or two taps without scanning a dense matrix of report kinds
and filter chips. Advanced filtering remains available in a focused sheet, with the active period
and filters visible outside it.

## Scope

- Reduce the reports landing screen to quick reports plus a smaller advanced-report path.
- Move period, account, category, payment-mode, and refund-policy controls into one filter sheet.
- Keep one selected report and its summary prominent.
- Preserve report loading, unavailable, no-data, export, share cancellation, and retry behavior.
- Add focused tests for report selection, filter application, report output, and exports.

## Explicit exclusions

- No report calculation or ledger changes.
- No new report kinds.
- No export format changes.
- No changes to refund-policy accounting semantics.
- No changes outside the reports screen and directly required shared UI primitives.

## Assumptions

- Quick reports are Cash flow, Category spending, Account balances, and Card outstanding.
- Monthly and yearly comparisons, account activity, payment modes, income, expenses, budget,
  net-worth, and exposure remain available through the advanced/More reports path.
- The active period and active-filter summary remain visible on the reports landing screen.
- Repository-generated report values and summaries remain authoritative.

## Alternatives considered

1. **Keep all report kinds visible**
   - Trade-off: Minimal navigation change, but the initial screen remains a control matrix.
2. **Use a dropdown to select reports**
   - Trade-off: Compact, but makes discovery and comparison weaker.
3. **Quick-report hub with advanced reports and filter sheet**
   - Trade-off: Requires focused composition changes, but makes the default task immediate and keeps
     advanced reporting available.

Recommended: Quick-report hub with advanced reports and filter sheet.

## Current behavior

The reports screen currently renders a selected-report hero, quick-report chips, a more-report
chip matrix, loading/error states, export controls, and a full filter sheet. It supports date, refund
policy, accounts, categories, and payment modes.

Implementation: [ReportsScreen.tsx](../../../../apps/mobile/src/screens/ReportsScreen.tsx).
Tests: [ReportsScreen.test.tsx](../../../../apps/mobile/src/screens/ReportsScreen.test.tsx).

Report definitions and calculations remain owned by reporting and ledger packages, with mobile
composing repository and export adapters as documented in
[architecture.md](../../../../docs/architecture.md) and
[accounting-rules.md](../../../../docs/accounting-rules.md).

## Proposed architecture

- Keep report kind, report parameters, and filtering state in `ReportsScreen`.
- Keep report calculation in `@expense/reporting` and the mobile repository adapter.
- Keep export generation and sharing in the existing import-export/export path.
- Extend shared UI primitives only if needed for a report hub, selected summary, or ledger result rows.
- Keep UI rendering free of financial calculations.

## UX direction

1. Workspace and selected period appear beneath the title.
2. A compact Filters control shows the active-filter count.
3. Four quick reports appear as a small 2x2 grid or equivalent compact list.
4. More reports are disclosed or grouped rather than always visible.
5. The selected report has one summary surface and a clear View summary action.
6. Export is secondary and remains unavailable where the platform does not support it.
7. Advanced filters open in a native sheet and apply together.

## State behavior

- Loading: show one report loading state, not a competing report/control matrix.
- No posted data: explain that no data matches the workspace and filters.
- Error: identify report availability and provide retry.
- Export: preserve progress, cancelled share, temporary-file, retry, and web-unavailable messaging.
- Custom range: block Apply filters until the range is valid.
- Filter cancel: discard draft values and preserve applied values.

## Accessibility

- Preserve 44pt iOS / 48dp Android targets.
- Give quick reports concise, unique names and selected state.
- Keep focus and screen-reader order: workspace, period/filter summary, quick reports, selected
  report, export.
- Keep sheet modal, cancel, apply, and validation behavior accessible.
- Do not use color alone for selected report or active filter state.
- Preserve text scaling and no-clipping behavior.

## Risks

- Moving filters could hide commonly used account/category options.
- The quick-report set could omit an important frequent report.
- Selected-report state could become stale while filters or report kind change.
- Export controls could remain visible even while report data is unavailable.
- Large account/category lists can make the filter sheet difficult to scan.

## Task list

1. [001 - Define report hierarchy](tasks/001-define-report-hierarchy.md)
2. [002 - Recompose report hub](tasks/002-recompose-report-hub.md)
3. [003 - Simplify filter sheet](tasks/003-simplify-filter-sheet.md)
4. [004 - Simplify report output and export](tasks/004-simplify-report-output-and-export.md)
5. [005 - Add report hub tests](tasks/005-add-report-hub-tests.md)
6. [006 - Verify reports flow](tasks/006-verify-reports-flow.md)
7. [007 - Complete and archive plan](tasks/007-complete-and-archive-plan.md)

## Acceptance criteria

- **AC1:** A common report is reachable without seeing the full report-kind matrix.
- **AC2:** Advanced filters are available in one sheet and do not dominate the landing screen.
- **AC3:** Active period and filter summary remain visible.
- **AC4:** One selected report and summary lead the report screen.
- **AC5:** Loading, unavailable, no-data, custom-range, and export states remain understandable.
- **AC6:** Narrow layouts and text scaling do not clip report names or controls.
- **AC7:** Report parameters and outputs remain ledger/reporting-derived and unchanged.

## Traceability

| Acceptance criterion | Task | Verification |
| --- | --- | --- |
| AC1 | [001 - Define report hierarchy](tasks/001-define-report-hierarchy.md), [002 - Recompose report hub](tasks/002-recompose-report-hub.md) | Report hub tests and live navigation |
| AC2 | [003 - Simplify filter sheet](tasks/003-simplify-filter-sheet.md) | Filter sheet tests and narrow-layout inspection |
| AC3 | [002 - Recompose report hub](tasks/002-recompose-report-hub.md), [003 - Simplify filter sheet](tasks/003-simplify-filter-sheet.md) | Filter summary and application tests |
| AC4 | [004 - Simplify report output and export](tasks/004-simplify-report-output-and-export.md) | Selected-report tests |
| AC5 | [004 - Simplify report output and export](tasks/004-simplify-report-output-and-export.md), [005 - Add report hub tests](tasks/005-add-report-hub-tests.md) | State tests and live export review |
| AC6 | [006 - Verify reports flow](tasks/006-verify-reports-flow.md) | Narrow-layout, text-scaling, and theme checks |
| AC7 | [002 - Recompose report hub](tasks/002-recompose-report-hub.md), [006 - Verify reports flow](tasks/006-verify-reports-flow.md) | Existing report tests and reporting suite |
