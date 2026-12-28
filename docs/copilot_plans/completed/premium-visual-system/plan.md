**Status:** completed

# Premium Visual System

## Goal

Replace repeated, equal-weight card surfaces with a deliberate premium finance visual system that
preserves the existing dark-and-gold brand, improves hierarchy, and remains consistent across
dashboard, transactions, reports, accounts, budgets, entry, and settings.

## User value

Users can identify the primary financial information first, scan records faster, and move between
screens with a coherent sense of depth and hierarchy. The app should feel deliberate and
private-ledger-like rather than visually repetitive.

## Scope

- Establish semantic surface roles for primary hero, supporting metrics, ledger sections, and
  records.
- Expand shared typography, spacing, radius, and elevation roles.
- Replace repeated card patterns in representative dashboard and report surfaces.
- Convert transaction data to a separator-led list with grouped dates.
- Refine forms and lists where repeated containers compete with content.
- Preserve existing finance labels, data ownership, navigation, and accounting behavior.
- Add deterministic component and screen-layout tests for the most material hierarchy changes.

## Explicit exclusions

- No accounting or money-calculation changes.
- No database or migration behavior changes.
- No navigation restructuring in this plan.
- No new data sources or report calculations.
- No replacement of platform-native controls with custom web-style components.
- No changes outside the shared UI and directly affected mobile surfaces.

## Assumptions

- The existing warm gold-and-black brand is retained.
- The app is adaptive across React Native phone layouts and will follow Android and iOS platform
  affordances.
- The premium effect should come from hierarchy, spacing, typography, and controlled depth rather
  than decorative imagery or gradients.
- A hero surface is used only for a primary financial position or report total.
- Ledger rows and grouped records use separators and tonal surfaces instead of nested cards.

## Alternatives considered

1. **Uniform visual polish**
   Adjust every card with slightly larger shadows and radius.
   - Trade-off: Fastest, but preserves the same flat visual rhythm and equal weight.
2. **Full visual-world replacement**
   Introduce a completely new palette, typeface, imagery, and component system.
   - Trade-off: More distinct, but higher risk and not grounded in the existing product identity.
3. **Semantic hierarchy system**
   Define hero, panel, row, and utility surface roles, then apply them to existing content.
   - Trade-off: Requires shared UI changes and focused screen updates, but directly removes the
     formulaic repetition while preserving established product language.

Recommended: Semantic hierarchy system.

## Current behavior

The shared theme has one `surface`, one `surfaceStrong`, a fixed 10/18/24 radius scale, fixed spacing,
and a gold dark-mode primary in [theme.tsx](../../../../packages/ui/src/theme.tsx).

The shared `Card` component applies the same border, radius, padding, and low shadow to every
instance in [components.tsx](../../../../packages/ui/src/components.tsx). The dashboard creates
multiple same-weight cards in [DashboardScreen.tsx](../../../../apps/mobile/src/screens/DashboardScreen.tsx).
The reports screen exposes filter and report choices through repeated chip/button surfaces in
[ReportsScreen.tsx](../../../../apps/mobile/src/screens/ReportsScreen.tsx).

## Proposed architecture

- Keep finance calculations in existing ledger/report packages and render their labels in mobile.
- Extend `@expense/ui` theme and primitive components with semantic surface roles.
- Keep screen-specific composition in mobile screens.
- Introduce reusable visual primitives only when they remove a real repeated pattern:
  - hero surface;
  - ledger/section list;
  - compact metric strip;
  - record row;
  - utility control.
- Use current React Native, bottom navigation, and shared component patterns. Do not introduce
  custom navigation or web-only styling.

## UX direction

- Dashboard: one hero surface for available spend or net worth, followed by a flat metric strip,
  movement chart/summary, and grouped recent records.
- Transactions: search and filters remain compact; records use separators and date groups instead
  of a card for every transaction.
- Reports: keep filter controls compact, lead with one report total, and use a ranked category or
  account list rather than a uniform card stack.
- Accounts and budgets: use grouped lists and one emphasized balance only where it is the primary
  task object.
- Entry and forms: preserve platform controls and validation; reduce nested containers and repeated
  borders.
- Loading, empty, error, and unavailable states remain calm and semantically distinct from normal
  data.

## Accessibility

- Preserve 44pt iOS / 48dp Android touch targets.
- Preserve Dynamic Type/sp text scaling and reading order.
- Use color only with text or icon labels; do not rely on gold for state.
- Focus and screen-reader order must match visual order.
- Background/surface contrast and gold accent contrast must remain passable in dark and light themes.
- Reduced-motion behavior must remain unchanged.

## Risks

- A stronger hero hierarchy could crowd smaller devices.
- Gold used too broadly will keep the uniform-accent problem.
- Separator-led lists can become visually dense without enough section rhythm.
- Shared primitive changes could affect many screens unintentionally.
- Text scaling and localization can expose fixed widths or line-height assumptions.

## Task list

1. [001 - Define visual roles](tasks/001-define-visual-roles.md)
2. [002 - Audit affected surfaces](tasks/002-audit-affected-surfaces.md)
3. [003 - Add shared UI primitives](tasks/003-add-shared-ui-primitives.md)
4. [004 - Restyle dashboard](tasks/004-restyle-dashboard.md)
5. [005 - Restyle transaction lists](tasks/005-restyle-transaction-lists.md)
6. [006 - Restyle reports and supporting screens](tasks/006-restyle-reports-and-supporting-screens.md)
7. [007 - Verify responsive visual system](tasks/007-verify-responsive-visual-system.md)
8. [008 - Complete and archive plan](tasks/008-complete-and-archive-plan.md)

## Acceptance criteria

- **AC1:** Shared visual roles exist and are used instead of every card receiving identical treatment.
- **AC2:** The dashboard has one clear visual priority and no repeated equal-weight card stack.
- **AC3:** Transaction rows scan as a ledger, with date grouping and separators instead of one card
  per item.
- **AC4:** Reports lead with one selected report total and reduce repeated filter/report chips.
- **AC5:** Supporting screens remain visually related without nested or redundant containers.
- **AC6:** Narrow phone layouts, text scaling, loading, empty, and error states remain readable.
- **AC7:** Existing finance data and actions remain unchanged.

## Traceability

| Acceptance criterion | Task | Verification |
| --- | --- | --- |
| AC1 | [001 - Define visual roles](tasks/001-define-visual-roles.md), [003 - Add shared UI primitives](tasks/003-add-shared-ui-primitives.md) | Shared theme/component tests and typecheck |
| AC2 | [002 - Audit affected surfaces](tasks/002-audit-affected-surfaces.md), [004 - Restyle dashboard](tasks/004-restyle-dashboard.md) | Dashboard screenshots and focused screen test |
| AC3 | [005 - Restyle transaction lists](tasks/005-restyle-transaction-lists.md) | Transaction rendered-state test and narrow-layout inspection |
| AC4 | [006 - Restyle reports and supporting screens](tasks/006-restyle-reports-and-supporting-screens.md) | Report screen test and visual screenshots |
| AC5 | [006 - Restyle reports and supporting screens](tasks/006-restyle-reports-and-supporting-screens.md) | Affected screen tests |
| AC6 | [007 - Verify responsive visual system](tasks/007-verify-responsive-visual-system.md) | Mobile tests, responsive screenshots, text-scaling verification |
| AC7 | [004 - Restyle dashboard](tasks/004-restyle-dashboard.md), [005 - Restyle transaction lists](tasks/005-restyle-transaction-lists.md), [006 - Restyle reports and supporting screens](tasks/006-restyle-reports-and-supporting-screens.md) | Existing screen tests plus mobile suite |
