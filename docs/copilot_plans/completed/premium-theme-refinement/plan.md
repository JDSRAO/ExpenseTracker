**Status:** completed

## Goal

Refine the Expense Tracker mobile UI around a restrained dark near-black and champagne-gold
presentation, with a coordinated warm light theme that retains green as the primary semantic and
action color. Preserve all existing finance behavior and platform-native interaction patterns.

## User value

Users get a more distinctive, calm, and premium financial interface while retaining familiar
navigation, readable statuses, and predictable controls. Dark mode should feel matte and private;
light mode should remain bright and trustworthy rather than becoming gold-heavy.

## Scope

- Extend the shared `@expense/ui` theme with exact light and dark palette roles.
- Keep green as the primary action and interactive color in light mode.
- Use champagne gold as a highlight and premium emphasis role in both themes.
- Apply the theme consistently to dashboard, transaction entry, transaction lists, budgets,
  accounts, reports, settings, dropdowns, dialogs, and navigation surfaces.
- Reuse existing React Native and React Navigation primitives.
- Preserve existing Material-style patterns: bottom tab navigation, buttons, text fields,
  floating action button, activity indicators, switches, dialogs, and bottom-sheet-style modals.
- Add theme and screen tests for the affected visual states.

## Explicit exclusions

- No accounting calculations or ledger behavior changes.
- No database or migration changes.
- No navigation restructuring.
- No new data sources, reports, imports, exports, or sync behavior.
- No full Material component-library adoption.
- No gold-only state that could replace meaningful text or icons.
- No roadmap status change.

## Assumptions

- Dark theme surfaces remain near-black: `#050505`, `#101010`, and `#1A1A1A`.
- Existing dark text and muted text remain `#F5F1E8` and `#A7A39B`.
- Dark mode primary is champagne gold `#D6B36A`, so shared selected states (for example the
  dropdown option and active tab) are gold. Champagne gold is also the dark `highlight` role, so
  dark selected states rely on a text or icon cue, not color alone.
- Light theme green remains `#176B3A` as the primary action color.
- Light surfaces remain warm and near-white, with existing pale-green-neutral border and surface
  relationships preserved unless contrast testing requires an adjustment.
- Gold may highlight selected or premium values in light mode only when it has passable contrast
  and is paired with text or an icon.
- The app is adaptive across React Native and should retain platform-native navigation and input
  affordances.

## Alternatives considered

1. **Gold primary in both themes**
   - Trade-off: stronger brand consistency, but a gold primary can reduce text contrast and
     weaken green's existing success or financial semantics.
2. **Uniform green-and-neutral palette**
   - Trade-off: safer and familiar, but less distinctive than the approved premium direction.
3. **Green primary in light mode with gold highlights**
   - Trade-off: the visual identity is not completely identical across themes, but it preserves
     semantic clarity and gives gold a premium accent role.

Recommended: green primary in light mode with champagne-gold highlights.

Implementation note: after review, dark mode uses champagne gold as its primary (option 1 for dark
only), while light mode keeps green primary with gold highlights. Gold never replaces success,
warning, or danger.

## Current behavior

The shared theme exposes background, surface, text, border, primary, success, warning, and danger
roles in [theme.tsx](../../../../packages/ui/src/theme.tsx).

The shared UI package already provides text roles, cards, fields, buttons, dropdowns, ledger rows,
groups, hero surfaces, and a floating action button in
[components.tsx](../../../../packages/ui/src/components.tsx).

React Navigation already supplies the bottom tab and native stack surfaces in
[App.tsx](../../../../apps/mobile/src/App.tsx). The app uses Expo Material Community icons and
React Native modals, date pickers, switches, alerts, and activity indicators.

No additional Material component library is required. The existing custom component package is
the correct owner for consistent theme tokens and reusable controls.

## Proposed architecture

- Keep package boundaries unchanged:
  - `@expense/ui` owns theme tokens and presentation primitives.
  - Mobile screens compose existing ledger/report results and pass labels into UI primitives.
  - React Navigation remains responsible for navigation chrome.
- Keep financial calculations out of React Native components.
- Extend the theme only in presentation-neutral roles. Do not add money calculations or account
  inference.
- Add explicit gold-highlight and on-highlight semantics where needed without allowing gold to
  become a substitute for success, warning, danger, or selected-state text.
- Reuse existing dropdown, modal, date-picker, button, field, activity, switch, and confirmation
  patterns before considering a component library.

## UX direction

- Dashboard: one hero financial position, flat supporting metrics, and separator-led records.
- Transactions: compact filters and fields, one clear primary save action, grouped ledger rows,
  and platform-native date selection.
- Budgets and accounts: grouped rows, prominent remaining or balance values, and clear progress
  states paired with labels.
- Reports: one selected report total, then ranked or grouped data.
- Settings: grouped choices with existing platform controls and clear destructive states.
- Loading, empty, error, retry, and unavailable states remain visible and reachable.

## Accessibility

- Preserve 44pt iOS and 48dp Android touch targets.
- Preserve Dynamic Type and Android `sp` scaling.
- Use text or icons alongside gold for selected and highlighted states.
- Use separate semantic success, warning, and danger colors.
- Maintain readable contrast in both themes and at 130% text scaling.
- Preserve visible focus, reading order, modal dismissal, and reduced-motion behavior.

## Risks

- Gold text may fail contrast on warm light surfaces.
- An overuse of gold can make selected, success, warning, and primary states ambiguous.
- Hard-coded colors can bypass the shared theme.
- Text scaling and localization can expose fixed widths or clipped financial values.
- Unreviewed modals or navigation bars can retain the wrong light/dark surface.

## Task list

1. [001 - Define theme token roles](tasks/001-define-theme-token-roles.md)
2. [002 - Audit theme and component usage](tasks/002-audit-theme-and-component-usage.md)
3. [003 - Implement shared theme roles](tasks/003-implement-shared-theme-roles.md)
4. [004 - Restyle dashboard and entry surfaces](tasks/004-restyle-dashboard-and-entry-surfaces.md)
5. [005 - Restyle ledger and supporting screens](tasks/005-restyle-ledger-and-supporting-screens.md)
6. [006 - Verify themes and responsive states](tasks/006-verify-themes-and-responsive-states.md)
7. [007 - Complete and archive plan](tasks/007-complete-and-archive-plan.md)

## Acceptance criteria

- **AC1:** Shared light/dark roles define neutral surfaces and explicit primary/highlight semantics.
- **AC2:** Green remains the light-mode primary action color; champagne gold is a restrained
  highlight role.
- **AC3:** Dashboard, entry, transactions, budgets, accounts, reports, settings, and navigation
  share the approved theme without changing behavior.
- **AC4:** Gold never carries state without an accompanying label or icon.
- **AC5:** Light/dark themes remain readable at narrow widths and 130% text scaling.
- **AC6:** Existing loading, empty, error, retry, confirmation, and modal flows remain usable.
- **AC7:** No accounting, database, migration, report, import, sync, or navigation behavior changes.

## Traceability

| Acceptance criterion | Task | Verification |
| --- | --- | --- |
| AC1 | [001](tasks/001-define-theme-token-roles.md), [003](tasks/003-implement-shared-theme-roles.md) | Theme tests, typecheck, lint |
| AC2 | [001](tasks/001-define-theme-token-roles.md), [003](tasks/003-implement-shared-theme-roles.md) | Component and contrast inspection |
| AC3 | [004](tasks/004-restyle-dashboard-and-entry-surfaces.md), [005](tasks/005-restyle-ledger-and-supporting-screens.md) | Mobile tests and visual inspection |
| AC4 | [003](tasks/003-implement-shared-theme-roles.md), [005](tasks/005-restyle-ledger-and-supporting-screens.md) | Component tests and accessibility inspection |
| AC5 | [006](tasks/006-verify-themes-and-responsive-states.md) | Mobile tests, narrow-layout and text-scaling verification |
| AC6 | [004](tasks/004-restyle-dashboard-and-entry-surfaces.md), [006](tasks/006-verify-themes-and-responsive-states.md) | Existing screen tests and visual-state inspection |
| AC7 | [002](tasks/002-audit-theme-and-component-usage.md), [006](tasks/006-verify-themes-and-responsive-states.md) | Accounting tests and unchanged behavioral suites |
