# Planning-focused Overview and Reports layout

**Status:** completed

## Goal

Redesign the existing Dashboard and Reports workflows as a planning-first experience while preserving
the current six-tab bottom navigation and all existing finance behavior.

The result should make the active planning period, available budget, income, spending, monthly
movement, budget health, card outstanding, and common reports immediately understandable. It should
also keep report filters and exports available without presenting every option at once.

## User value

- Start at the primary planning question: what remains available to spend now.
- Compare current-month income and spending quickly.
- See budget and card status without navigating to separate screens.
- Choose common reports in one step, then reveal advanced filters only when needed.
- Add a transaction quickly from planning screens without adding or hiding a bottom tab.

## Scope

- Preserve all six existing bottom tabs.
- Rename the Dashboard presentation concept to Overview in the mobile UI.
- Redesign the Overview hierarchy and period controls.
- Add current month, last month, and custom date-range controls.
- Add an accessible floating add-transaction action.
- Redesign Reports into quick report categories plus an explicit filter sheet.
- Preserve existing report calculations, exports, transactions, workspaces, and immutable ledger behavior.

## Explicit exclusions

- No navigation changes to the six existing bottom tabs.
- No accounting, ledger-builder, posting, reversal, refund, or budget-calculation changes.
- No database migration or schema change.
- No redesign of Fast Entry, Budgets, Accounts, Goals, Settings, or Transaction Detail internals.
- No report export format or report contract redesign.
- No roadmap or release-status changes.

## Assumptions and open decisions

- Overview and Reports default to the active workspace and the current local calendar month.
- Last month means the previous complete calendar month.
- Custom ranges use inclusive local `YYYY-MM-DD` boundaries.
- “Available to spend” uses the existing ledger-derived remaining-budget result; React Native does not
  calculate it.
- Budget health uses existing budget report state and remains color-independent.
- The FAB can open the existing Fast Entry modal while the six-tab layout remains unchanged.
- Common Reports should include Cash flow, Category spending, Account balances, Card outstanding,
  Net worth, and Monthly comparison. Other existing report kinds remain available in a focused
  “More reports” section.

## Current behavior and source of truth

- [DashboardScreen](../../../../apps/mobile/src/screens/DashboardScreen.tsx) currently leads with
  total wealth and also has separate full-width add-transaction and goals actions.
- [ReportsScreen](../../../../apps/mobile/src/screens/ReportsScreen.tsx) places date, account,
  category, payment-mode, and refund-policy controls above every report type.
- [DashboardView](../../../../apps/mobile/src/data/types.ts) exposes income, expenses, cash flow,
  net worth, assets, liabilities, card outstanding, remaining budget, category spending, trend, and
  recent transactions.
- [sqliteRepository](../../../../apps/mobile/src/data/sqliteRepository.ts) derives the dashboard
  from reporting services and currently loads the dashboard without a mobile-defined period parameter.
- [App tabs](../../../../apps/mobile/src/App.tsx) owns the six-tab bottom navigator.
- [architecture](../../../architecture.md) requires UI to render package-derived results and keep
  accounting calculations out of React Native.
- [accounting rules](../../../accounting-rules.md) remain authoritative for money and ledger behavior.

## Proposed architecture

Keep the change in the mobile package, the existing SQLite repository adapter, and shared UI
components. Reuse reporting package functions for period-aware values. Do not introduce duplicate
cash-flow, budget, or card calculations in React Native.

The Overview flow becomes:

1. Select current month, last month, or a custom inclusive local date range.
2. Request the existing dashboard/report read model for that range.
3. Render the available-to-spend, income, spending, monthly movement, budget health, card
   outstanding, and recent-transaction states.
4. Use the shared FAB to open the existing Fast Entry route.

The Reports flow becomes:

1. Show quick report categories first.
2. Show the selected report and active period summary.
3. Open Filters to stage date, account, category, payment-mode, and refund-policy selections.
4. Apply valid filters and regenerate the existing report list or selected report.
5. Preserve existing XLSX/PDF and cancellation behavior for supported devices.

The period contract belongs in the mobile repository adapter. The reporting package continues to
calculate report values and does not move any calculation into the UI.

## UX states

- Loading: retain a bounded loading indicator and avoid replacing existing data abruptly.
- Empty: explain that no posted data matches the period and offer a period or filter reset.
- Error: preserve an explicit retry action.
- Invalid custom range: show an inline error and prevent loading the invalid range.
- FAB: remain above the tab bar and scroll content with a 56 px target and accessible label.
- Report filter sheet: use Apply and Cancel, stage changes, and keep applied filters identifiable.
- Export: preserve progress, cancellation, unavailable-platform, and share-failure feedback.

## Risks

- The FAB may cover content or labels on short screens or with dynamic text.
- Period-aware dashboard data may require a repository method signature change and test updates.
- Custom ranges need validation and inclusive local-date semantics.
- Report filters moved into a sheet can lose draft state unless staged and applied explicitly.
- Dashboard labels must not imply budget or card values that are not present or are zero due to empty data.

## Ordered tasks

1. [Define period-aware Overview and shared layout contracts](tasks/001-period-layout-contracts.md)
2. [Redesign the Overview screen](tasks/002-overview-screen.md)
3. [Add the reusable floating add-transaction action](tasks/003-floating-add-action.md)
4. [Redesign the Reports screen](tasks/004-reports-screen.md)
5. [Add layout and interaction tests](tasks/005-layout-tests.md)
6. [Complete verification and archive the plan](tasks/006-verify-and-archive.md)

## Feature-level acceptance criteria

- **AC-1:** All six existing bottom tabs remain present and usable.
- **AC-2:** Overview defaults to the current local calendar month and supports last month and custom ranges.
- **AC-3:** Available to spend is the primary Overview value; income and spending are equally clear secondary values.
- **AC-4:** Overview renders monthly movement, budget health, card outstanding, and recent transactions.
- **AC-5:** React Native does not calculate or duplicate accounting, budget, or money values.
- **AC-6:** The FAB opens Fast Entry and remains accessible without covering scroll or navigation content.
- **AC-7:** Reports lead with quick report categories and hide advanced filters behind an explicit filter sheet.
- **AC-8:** Reports preserve existing filtering, export, empty, error, cancellation, and retry behavior.
- **AC-9:** Small screens, dynamic text, safe areas, and both themes remain usable.
- **AC-10:** Existing accounting and report tests pass after the layout changes.

## Traceability

| Acceptance criterion | Task | Verification |
| --- | --- | --- |
| AC-1, AC-6 | [002](tasks/002-overview-screen.md), [003](tasks/003-floating-add-action.md) | Mobile navigation and FAB tests; Android/iOS device review |
| AC-2, AC-3, AC-4, AC-5 | [001](tasks/001-period-layout-contracts.md), [002](tasks/002-overview-screen.md) | Period-state tests and `pnpm --filter @expense/mobile test` |
| AC-7, AC-8 | [004](tasks/004-reports-screen.md) | Reports interaction tests and export regression tests |
| AC-9 | [002](tasks/002-overview-screen.md), [004](tasks/004-reports-screen.md), [005](tasks/005-layout-tests.md) | Small-screen and text-scaling test review |
| AC-10 | [005](tasks/005-layout-tests.md), [006](tasks/006-verify-and-archive.md) | `pnpm test:accounting`, `pnpm typecheck`, `pnpm lint`, and workspace/mobile tests |
