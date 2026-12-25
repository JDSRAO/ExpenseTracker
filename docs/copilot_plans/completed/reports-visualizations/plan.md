# Reports visualizations

**Status:** completed

## Goal and user value

Make report data faster to understand while preserving exact ledger values and report filter
context. Add a category-spending donut, budget progress bars, and asset/liability account-balance
bars to the existing Reports screen.

## Scope

- Add ledger/reporting-derived presentation data for category composition and account/budget
  visualization.
- Add reusable, accessible chart primitives in `@expense/ui`.
- Integrate the chart primitives into the selected-report output on `ReportsScreen`.
- Preserve exact-value tables, reporting-currency labels, refund policy, filters, export actions,
  loading, empty, requires-data, and error states.
- Cover category aggregation, negative and zero values, mixed-currency context, text scaling,
  light/dark themes, and screen-reader reading order.

## Explicit exclusions

- No accounting formulas, journal mutations, database migrations, or report-kind additions.
- No net-worth calculation in mobile or account-balance presentation.
- No export-format changes.
- No cash-flow or trend-chart redesign outside the existing bar fallback.
- No changes to refund attribution or budget utilization semantics.
- No roadmap status changes in this planning task.

## Assumptions and open decisions

- Category composition is a donut only when at least two positive category rows are available.
- The reporting package groups only presentation segments: small categories may be aggregated into
  an exact `Other` presentation row, while the exact report rows remain available. The default
  presentation limit is four named category slices plus one exact `Other` slice; five or fewer
  category rows remain unchanged.
- Account balances use separate asset and liability horizontal bars. Liabilities display as
  outstanding amounts with explicit liability classification, not negative asset values.
- Budget utilization uses exact allocated and actual values and status labels; bars cap their visual
  ratio at 100% while exact exceeded amounts remain visible.
- The existing quick-report and advanced-report selector remains the navigation model.
- React Native continues to own screen composition; `@expense/reporting` owns report ratios and
  `@expense/ui` owns only rendering.

## Alternatives considered

1. **Use pie/donut charts for every report**
   - Trade-off: Familiar composition visuals, but misleading for signed balances, budget progress,
     and time comparisons.
2. **Replace report tables with charts**
   - Trade-off: Visually compact, but hides exact values and weakens accessibility and financial trust.
3. **Use chart types matched to the report question**
   - Recommended. Donuts show category composition; bars show budget and account comparisons;
     exact tables remain authoritative and visible.

## Current behavior and source references

- [ReportsScreen.tsx](../../../../apps/mobile/src/screens/ReportsScreen.tsx) selects one report and
  renders bar chart fallbacks for cash flow, category spending, and budget versus actual.
- [reportPresentation.tsx](../../../../packages/ui/src/reportPresentation.tsx) provides the chart
  frame, exact table, bar chart, and chart accessibility contract.
- [reporting/src/index.ts](../../../../packages/reporting/src/index.ts) owns report calculation,
  chart ratios, category rows, budget rows, and account-balance rows.
- [accounting-rules.md](../../../../docs/accounting-rules.md) requires exact minor units and
  normalized account behavior.
- [architecture.md](../../../../docs/architecture.md) requires reporting and ledger packages to
  own calculations and React Native to render results.

## Proposed architecture

1. Reporting presentation contracts derive category composition, account groups, and exact chart
   ratios from existing executable report rows. They do not change the underlying report kind or
   ledger totals.
2. Shared UI primitives in `@expense/ui` receive already-normalized exact text and ratios. The donut
   supports accessibility labels and an exact-value legend; progress and account bars support signed
   labels and state text.
3. `ReportsScreen` chooses a chart primitive based on report kind and passes only reporting-derived
   values. It retains existing loading, unavailable, empty, export, and retry states.

## User flow and state behavior

1. The user chooses one quick or advanced report.
2. The selected report shows its period, filter context, currency, headline, and chart.
3. Category spending:
   - positive composition rows produce a donut;
   - two or fewer meaningful rows use the exact table and bar fallback;
   - many small rows may appear as an exact presentation `Other` row;
   - refunds follow the selected original-date/refund-date policy.
4. Budget versus actual:
   - each budget shows actual, allocated, remaining/exceeded text, and a capped visual ratio;
   - warning and exceeded statuses are textual, not color-only.
5. Account balances:
   - assets and liabilities are separate sections;
   - liability rows use outstanding text;
   - exact values remain visible and net worth is not calculated on this screen.
6. Loading, requires-data, no-match, and error states keep their existing copy and actions and do
   not render a misleading zero chart.

## Accessibility

- Chart containers expose concise summary labels and exact values.
- Exact-value tables retain screen-reader reading order.
- Donut slices are accompanied by labels and percentages or exact legend values.
- Status uses text and icon/shape cues in addition to color.
- All chart-adjacent controls meet 44pt iOS / 48dp Android targets.
- Layouts support Dynamic Type/sp text scaling without clipped labels.
- Dark and light themes use existing theme tokens and pass text contrast.

## Risks

- A reporting presentation contract could accidentally recalculate or infer accounting values.
- Large category lists could create unreadably small donut slices.
- Negative or mixed-currency values could become misleading if composed as parts of a whole.
- Account rows could lose asset/liability classification in rendering.
- Budget visual ratios could imply 100% utilization when exact actual values exceed allocated values.
- Shared UI changes could affect existing bar-chart consumers.

## Task list

1. [001 - Define chart presentation contracts](tasks/001-chart-presentation-contracts.md) - add
   reporting-owned composition and chart data without changing ledger behavior.
2. [002 - Add reusable report chart primitives](tasks/002-reusable-chart-primitives.md) - depends
   on task 001 for exact presentation data and builds donut, account, and budget primitives.
3. [003 - Integrate reports screen visuals](tasks/003-integrate-reports-screen.md) - depends on task
   002 and composes the right chart by report kind.
4. [004 - Add chart invariant and accessibility tests](tasks/004-chart-tests-and-docs.md) - depends
   on task 003 and verifies exact values, states, responsive behavior, and documentation.
5. [005 - Complete and archive plan](tasks/005-complete-and-archive-plan.md) - final audit and
   archive gate; depends on tasks 001-004.

## Acceptance criteria

- **AC-01:** Category spending displays a donut for two or more positive composition rows, uses an
  exact `Other` rule for small segments, and always retains exact category values.
- **AC-02:** Budget versus actual uses visual bars capped at 100% and exposes exact actual,
  allocated, remaining/exceeded values and status text.
- **AC-03:** Account balances display asset and liability sections as horizontal bars with exact
  outstanding labels and no net-worth calculation on the account screen.
- **AC-04:** Loading, unavailable, no-match, empty, error, mixed-currency, zero, and negative
  states remain truthful and do not render misleading charts.
- **AC-05:** Chart content has chart summary/accessibility labels and exact values in reading order.
- **AC-06:** Narrow phone layouts and text scaling do not clip labels or controls.
- **AC-07:** Reporting remains exact-minor-unit and mobile contains no financial calculations.

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01 | [001](tasks/001-chart-presentation-contracts.md); [002](tasks/002-reusable-chart-primitives.md); [003](tasks/003-integrate-reports-screen.md) | Reporting and UI tests plus report screen test |
| AC-02 | [002](tasks/002-reusable-chart-primitives.md); [003](tasks/003-integrate-reports-screen.md) | Budget presentation tests and mobile report tests |
| AC-03 | [001](tasks/001-chart-presentation-contracts.md); [002](tasks/002-reusable-chart-primitives.md); [003](tasks/003-integrate-reports-screen.md) | Account report and mobile report tests |
| AC-04 | [003](tasks/003-integrate-reports-screen.md); [004](tasks/004-chart-tests-and-docs.md) | State tests and narrow/theme verification |
| AC-05 | [002](tasks/002-reusable-chart-primitives.md); [004](tasks/004-chart-tests-and-docs.md) | Accessibility contract and component tests |
| AC-06 | [003](tasks/003-integrate-reports-screen.md); [004](tasks/004-chart-tests-and-docs.md) | Mobile tests, text-scaling, and responsive checks |
| AC-07 | [001](tasks/001-chart-presentation-contracts.md); [004](tasks/004-chart-tests-and-docs.md) | Reporting suite, accounting suite, typecheck, and lint |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Tasks cover the acceptance criteria.
- [x] Dependencies are understood and the graph is acyclic.
- [x] Financial ownership and accessibility risks are surfaced.
