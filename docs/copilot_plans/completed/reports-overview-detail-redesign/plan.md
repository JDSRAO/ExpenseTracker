**Status:** completed

# Reports overview and detail redesign

## Goal

Replace the current reports landing/control matrix with an intuitive financial analysis hub:

1. A ledger-derived monthly snapshot leads the screen.
2. Primary report cards provide clear drill-down routes.
3. Each report opens in a focused detail screen.
4. Period and filters remain consistent across overview and detail views.
5. XLSX/PDF export remains contextual to report detail and is never promoted as a separate Reports tab.

## User value

Users can answer “What happened in this period?” immediately, choose a report by intent, inspect exact values, and export the active report without scanning a dense report-kind matrix.

## Scope

- Redesign [ReportsScreen.tsx](../../../../apps/mobile/src/screens/ReportsScreen.tsx) as the Reports overview.
- Add a dedicated report-detail route and mobile screen for the currently supported report kinds.
- Show the current workspace, reporting currency, period, and active-filter summary.
- Expose primary cards for Cash Flow, Categories, and Accounts.
- Place Budgets and Statements in the View all report library.
- Include concise, ledger-derived monthly snapshot insights.
- Support source-transaction drill-down from category and account reports.
- Preserve staged filter Apply/Cancel behavior and custom-range validation.
- Preserve XLSX/PDF export, cancellation, failure, retry, web-unavailable, and no-data behavior.
- Preserve ledger/reporting package ownership and exact report values.
- Use existing shared UI primitives and native navigation patterns.

## Explicit exclusions

- No separate Export tab or export-report library.
- No saved report history or export-history screen.
- No new accounting formulas or report calculations in React Native.
- No new report kinds.
- No schema or migration changes.
- No currency inference or mixed-currency headline totals.
- No unsupported forecasts, pace claims, spendable balances, or goal analytics.
- No roadmap-status or completed-plan edits in implementation tasks.

## Assumptions

- Net cash flow means reporting-currency income minus expenses for the selected period.
- The initial overview uses exact, repository-derived summary values only.
- Cash Flow is the primary detail route.
- Categories and Accounts are prominent secondary routes.
- Budgets and Statements are secondary routes in View all.
- Lower-frequency and advanced report kinds remain in a View all report library.
- A dedicated native stack route is preferred to inline report expansion.
- Filter and period state are retained when returning from detail.
- Saved report history and export history are excluded.
- Source transactions are in scope for category/account drill-down.
- Monthly snapshot insights are in scope for the MVP.
- Snapshot insights are factual ledger-derived observations, not forecasts or unsupported pace claims.

## Current behavior and source of truth

- [ReportsScreen.tsx](../../../../apps/mobile/src/screens/ReportsScreen.tsx) currently owns report selection, staged filters, quick/advanced report groups, tile summaries, chart output, export, and recovery states.
- [ReportsScreen.test.tsx](../../../../apps/mobile/src/screens/ReportsScreen.test.tsx) verifies report selection and export behavior.
- [navigation types](../../../../apps/mobile/src/navigation/types.ts) define the current stack and tab routes.
- [report kinds](../../../../packages/ledger/src/reports.ts) define the authoritative report-kind contract.
- [reporting service](../../../../packages/reporting/src/index.ts) owns report generation.
- [architecture.md](../../../../docs/architecture.md) requires UI to render package-derived results.
- [accounting-rules.md](../../../../docs/accounting-rules.md) defines exact money, currencies, refunds, budgets, and card semantics.

## Proposed architecture

- Keep `ReportsScreen` as the tab-level overview and report-library entry point.
- Add a `ReportDetail` stack route with report kind and any filter context supplied explicitly.
- Keep report loading/filter state in mobile composition, while report values remain in `@expense/reporting`.
- Reuse existing filter state and report export callbacks through a small report-detail state boundary rather than duplicating account/category/payment calculations.
- Preserve export generation in `@expense/import-export`; mobile only handles file and share behavior.
- Reuse [AccountSpendingChart.tsx](../../../../apps/mobile/src/components/AccountSpendingChart.tsx) and existing report chart components where they match the detail contract.
- No UI package should calculate money or classify accounts/currencies.

## UX journey

1. User opens Reports and sees workspace, reporting currency, period/filter summary, and monthly snapshot.
2. User applies a period or staged filter and sees the overview reload.
3. User taps Cash Flow, Categories, or Accounts.
4. A native detail screen opens with report context, chart, exact rows, and contextual export actions.
5. User drills into a category or account row to exact report totals or matching source transactions.
6. User opens export only in report detail, chooses XLSX/PDF, and sees generation, writing, sharing, success, cancellation, or retry.
7. User returns to the overview with workspace, period, filters, and overview selection context preserved.
8. User uses View all to reach Budgets, Statements, and lower-frequency or advanced report kinds.

## Visual mockup alignment

The approved direction is a **monthly brief followed by a report library**. It combines the strongest
parts of the earlier Monthly Brief and drill-down previews:

- The overview is led by exact net cash flow, income, and spending for the selected period.
- A compact insight area identifies factual period observations, such as the highest spending category or
  highest source-account spending, only when the reporting service supplies exact supporting values.
- The report library is a restrained two-column card grid rather than a dense report-kind matrix.
- Cash Flow is the primary card; Categories and Accounts are prominent secondary cards.
- Budgets and Statements are in View all rather than the initial overview.
- View all reveals Budgets, Statements, and lower-frequency or advanced reports.
- Report detail replaces inline expansion and uses a native back route.
- XLSX and PDF remain in the report-detail header or overflow action, never in the bottom tab bar.
- The earlier “left” and “under pace” copy is excluded because it is not an approved reporting contract.

Reference wireframes:

- [Monthly report overview](assets/reports-overview-wireframe.svg)
- [Report detail and contextual export](assets/report-detail-wireframe.svg)

![Monthly report overview reference](assets/reports-overview-wireframe.svg)

![Report detail reference](assets/report-detail-wireframe.svg)

## State and recovery behavior

- Loading: one screen-level loading state and non-competing placeholder cards.
- No posted data: explain that posted financial activity is required.
- No filter matches: explain that no report rows match and provide Edit filters/Clear filters.
- Report unavailable: show retry when the recovery is retryable; restore backup guidance when non-retryable.
- Export unavailable: explain web/platform limitations and empty-report conditions.
- Export cancelled: remain in the detail with a clear cancellation message.
- Export failure: identify font, serialization, storage, size, or sharing failure and provide Retry or narrower filters.
- Custom range: block Apply until the existing range validation passes.

## Accessibility

- Use 44pt iOS / 48dp Android touch targets.
- Give every card one accessible label and action.
- Keep reading order: workspace/context, snapshot, primary report cards, secondary cards, View all.
- Keep exact values in text even when a chart is present.
- Use text for progress and trend status; never rely on color alone.
- Preserve Dynamic Type and high-font scaling for headings, amounts, and row labels.
- Preserve platform Back behavior and native filter-sheet modality.

## Risks

- Snapshot copy could imply spendable balance or a forecast. The initial hero is limited to exact net cash flow,
  income, and spending.
- Insights must use reporting-derived values. Comparison, pace, forecast, or trend copy requires an
  approved reporting contract and must not be inferred in React Native.
- A second report-detail implementation could drift from the existing report screen/export behavior.
- Preserving filter state across stack routes can produce stale report parameters.
- Large category/account lists and exact amounts can overflow at high text scale.
- Card values could be confused with spending or account balances; each card label must identify liability, statement, or credit context.

## Ordered tasks

1. [001 - Define report navigation and detail contract](tasks/001-report-navigation-contract.md) — no prerequisites.
2. [002 - Build reports overview](tasks/002-build-reports-overview.md) — depends on 001.
3. [003 - Add report detail route](tasks/003-add-report-detail-route.md) — depends on 001.
4. [004 - Implement category and account drilldowns](tasks/004-category-account-drilldowns.md) — depends on 002 and 003.
5. [005 - Consolidate filters and contextual exports](tasks/005-filters-contextual-exports.md) — depends on 002 and 003.
6. [006 - Add empty recovery and accessibility states](tasks/006-empty-recovery-accessibility.md) — depends on 002 and 003.
7. [007 - Add focused reports journey tests](tasks/007-reports-journey-tests.md) — depends on 004, 005, and 006.
8. [008 - Complete verification and archive](tasks/008-verify-and-archive.md) — final gate; depends on every preceding task.

## Acceptance criteria

- **AC1:** The Reports overview is workspace/report-context aware and leads with exact net cash flow.
- **AC2:** Cash Flow, Categories, and Accounts are reachable in no more than two taps; Budgets and Statements are reachable through View all.
- **AC3:** Report detail opens in a native route and preserves period/filter state on Back.
- **AC4:** Category and account detail use repository/report-derived values without UI-side money calculations.
- **AC5:** XLSX/PDF export exists in report detail only and preserves existing success/cancellation/failure behavior.
- **AC6:** Loading, no-data, no-matches, unavailable, custom-range, export, and retry states are understandable.
- **AC7:** Dynamic Type, contrast, touch targets, and screen-reader labels remain usable.
- **AC8:** Existing report kinds and exact export contents remain unchanged.

## Traceability

| Acceptance criterion | Task(s) | Verification |
| --- | --- | --- |
| AC1 | [001](tasks/001-report-navigation-contract.md), [002](tasks/002-build-reports-overview.md) | Overview tests and screenshot/text review |
| AC2 | [002](tasks/002-build-reports-overview.md), [003](tasks/003-add-report-detail-route.md) | Navigation tests |
| AC3 | [003](tasks/003-add-report-detail-route.md), [005](tasks/005-filters-contextual-exports.md) | Detail/back/filter-state tests |
| AC4 | [004](tasks/004-category-account-drilldowns.md) | Mobile tests plus reporting fixture verification |
| AC5 | [005](tasks/005-filters-contextual-exports.md) | Export success/cancel/failure tests |
| AC6 | [006](tasks/006-empty-recovery-accessibility.md), [007](tasks/007-reports-journey-tests.md) | State tests and narrow-layout review |
| AC7 | [006](tasks/006-empty-recovery-accessibility.md), [007](tasks/007-reports-journey-tests.md) | Dynamic Type, contrast, and accessibility verification |
| AC8 | [004](tasks/004-category-account-drilldowns.md), [007](tasks/007-reports-journey-tests.md) | Mobile/reporting/export tests and accounting verification |

## Review checklist

- [x] Scope and exclusions are clear.
- [x] Task dependencies cover overview, detail, drill-down, export, recovery, and verification.
- [x] Acceptance criteria map to tasks and executable verification.
- [x] Export remains contextual and no separate Export tab is introduced.
- [x] Accounting and reporting invariants remain in owning packages.
- [x] No unsupported headline, forecast, or goal behavior is included.
