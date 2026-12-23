**Status:** completed

# Dashboard Focal Hierarchy

## Goal

Establish one clear financial focal point on the dashboard while keeping workspace, period,
movement, balances, and recent activity visually secondary.

## User value

Users can understand their current financial position quickly, without competing cards and repeated
containers. The dashboard should remain dense enough for finance data but feel intentional and
premium.

## Scope

- Recompose only the dashboard screen and directly required shared UI primitives.
- Make “Available to spend” or the existing primary value the visual hero.
- Reduce period and workspace controls to a compact supporting hierarchy.
- Replace equal-weight metric cards with a flat metric strip.
- Simplify monthly movement and net-worth/balance sections.
- Preserve loading, empty, error, refresh, period, workspace, and recent-transaction states.

## Explicit exclusions

- No reporting, ledger, or monetary calculation changes.
- No database or migration changes.
- No navigation restructuring.
- No transaction-entry, reports, or other-screen redesign.
- No change to bottom-tab behavior or floating-add behavior.

## Assumptions

- Existing repository/report labels remain the source of truth.
- “Available to spend” is the hero only when a remaining-budget value is meaningful.
- Empty and unavailable states must not imply zero financial position from missing data.
- Shared UI primitives may be extended but should remain reusable and finance-neutral.
- The existing dark-and-gold brand direction is preserved.

## Alternatives considered

1. **Increase every card's elevation**
   - Trade-off: Fast to implement, but all elements remain equally important.
2. **Create a chart-first dashboard**
   - Trade-off: Visually expressive, but can delay the immediate answer when the core need is
     available spend or net worth.
3. **One hero plus supporting strip and grouped sections**
   - Trade-off: Requires deliberate composition, but creates the clearest hierarchy and uses
     existing ledger data.

Recommended: One hero plus supporting strip and grouped sections.

## Current behavior

The dashboard currently presents a workspace header, planning-period card, add-actions, total wealth,
cash-flow/budget metric cards, monthly movement, balances, and recent transactions in repeated
cards. Its implementation is in
[DashboardScreen.tsx](../../../../apps/mobile/src/screens/DashboardScreen.tsx).

The focused tests are in
[DashboardScreen.test.tsx](../../../../apps/mobile/src/screens/DashboardScreen.test.tsx).
The screen consumes package-derived dashboard values rather than calculating money itself.
Shared card and text behavior lives in [components.tsx](../../../../packages/ui/src/components.tsx)
and [theme.tsx](../../../../packages/ui/src/theme.tsx).

## Proposed architecture

- Keep `repository.dashboard(workspaceId, period)` and existing `DashboardView` values authoritative.
- Keep period validation and selection in `DashboardScreen`.
- Keep shared visual primitives in `@expense/ui`.
- Keep screen-specific composition in `DashboardScreen`.
- Do not calculate or infer money, budgets, balances, or trend values in React Native.
- Use existing transaction navigation and refresh behavior.

## UX direction

Reading order:

1. Overview title and compact workspace control.
2. Compact planning-period context.
3. One available-to-spend hero.
4. Income, spending, and net-cash-flow metric strip.
5. Monthly movement.
6. Net-worth/balance and card context.
7. Recent transactions.
8. Existing add action.

## State behavior

- Loading: preserve a calm content placeholder and existing pull-to-refresh behavior.
- Populated: show the hero and supporting sections only from complete data.
- Empty: explain that no activity exists; do not present missing budget data as a real zero position.
- Error: explain that the overview is unavailable and offer retry.
- Custom range: remain compact and validate before changing the active period.
- Text scaling: amounts and labels wrap or reflow without hiding currency context.

## Accessibility

- Preserve 44pt iOS / 48dp Android targets.
- Preserve Dynamic Type/sp text scaling.
- Maintain reading order matching the visual hierarchy.
- Gold or low-contrast text must not carry meaning without a label.
- Preserve refresh, retry, period, workspace, and transaction accessibility labels.

## Risks

- Large currency values can overflow at narrow widths or 130% text scaling.
- Hero copy can imply budget availability when no active budget exists.
- Replacing cards can reduce the visual distinction between sections.
- Shared primitives can unintentionally affect other screens.
- Empty and error states need explicit hierarchy without fabricating values.

## Task list

1. [001 - Audit dashboard hierarchy](tasks/001-audit-dashboard-hierarchy.md)
2. [002 - Add dashboard primitives](tasks/002-add-dashboard-primitives.md)
3. [003 - Recompose populated dashboard](tasks/003-recompose-populated-dashboard.md)
4. [004 - Recompose dashboard states](tasks/004-recompose-dashboard-states.md)
5. [005 - Update dashboard tests](tasks/005-update-dashboard-tests.md)
6. [006 - Verify dashboard hierarchy](tasks/006-verify-dashboard-hierarchy.md)
7. [007 - Complete and archive plan](tasks/007-complete-and-archive-plan.md)

## Acceptance criteria

- **AC1:** A user identifies the primary financial value within five seconds.
- **AC2:** The dashboard has one hero and no repeated equal-weight card stack.
- **AC3:** Income, spending, and net cash flow remain compact and readable.
- **AC4:** Period and workspace controls remain secondary but usable.
- **AC5:** Empty, loading, error, and custom-range states remain accurate and recoverable.
- **AC6:** Narrow layouts and text scaling do not clip currency values or reorder information.
- **AC7:** Dashboard presentation does not change repository-derived values or navigation behavior.

## Traceability

| Acceptance criterion | Task | Verification |
| --- | --- | --- |
| AC1 | [001 - Audit dashboard hierarchy](tasks/001-audit-dashboard-hierarchy.md), [003 - Recompose populated dashboard](tasks/003-recompose-populated-dashboard.md) | Dashboard screenshots and focused screen test |
| AC2 | [002 - Add dashboard primitives](tasks/002-add-dashboard-primitives.md), [003 - Recompose populated dashboard](tasks/003-recompose-populated-dashboard.md) | Populated-screen test and visual review |
| AC3 | [003 - Recompose populated dashboard](tasks/003-recompose-populated-dashboard.md) | Dashboard test assertions |
| AC4 | [003 - Recompose populated dashboard](tasks/003-recompose-populated-dashboard.md), [005 - Update dashboard tests](tasks/005-update-dashboard-tests.md) | Period and workspace interaction tests |
| AC5 | [004 - Recompose dashboard states](tasks/004-recompose-dashboard-states.md), [005 - Update dashboard tests](tasks/005-update-dashboard-tests.md) | State tests and live refresh/retry review |
| AC6 | [006 - Verify dashboard hierarchy](tasks/006-verify-dashboard-hierarchy.md) | Narrow-layout, text-scaling, and theme checks |
| AC7 | [003 - Recompose populated dashboard](tasks/003-recompose-populated-dashboard.md), [006 - Verify dashboard hierarchy](tasks/006-verify-dashboard-hierarchy.md) | Existing dashboard tests and mobile suite |
