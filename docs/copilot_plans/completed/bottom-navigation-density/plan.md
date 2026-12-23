**Status:** completed

# Bottom Navigation Density

## Goal

Reduce the crowded six-item bottom navigation to five primary destinations while preserving access
to Settings and lower-frequency app tools.

## User value

Primary sections remain readable and easy to reach at narrow phone widths. Less-frequent Settings
and utility destinations remain discoverable without competing in the bottom tab bar.

## Scope

- Keep Overview, Transactions, Budgets, Accounts, and Reports as bottom tabs.
- Remove Settings from the bottom tab bar.
- Provide a clear app-level entry point for Settings.
- Preserve all existing stack routes and nested navigation.
- Preserve active, accessibility, and back-navigation behavior.

## Explicit exclusions

- No changes to the feature surfaces behind navigation.
- No accounting or ledger behavior changes.
- No removal of Categories, Payment Modes, imports, recurring transactions, reconciliation,
  credit-card statements, goals, or Settings.
- No tablet rail/drawer redesign unless approved in a separate plan.

## Assumptions

- Five primary destinations is the smallest intended permanent bottom navigation.
- Settings remains in the native stack route rather than as a fifth/floating tab.
- An app-level profile, workspace menu, or header control is the preferred replacement entry point.
- Existing route names and stack parameters remain stable unless navigation tests require an update.

## Alternatives considered

1. **Six compressed tabs**
   - Trade-off: Minimal route change, but labels and targets remain crowded.
2. **Five tabs plus Settings in an app menu**
   - Trade-off: Requires one replacement entry point, but preserves all destinations and platform
     bottom-navigation conventions.
3. **Navigation rail or drawer**
   - Trade-off: Better on wide devices, but changes the phone mental model and is beyond this scope.

Recommended: Five tabs plus Settings in an app-level menu.

## Current behavior

The bottom tab navigator currently defines Dashboard, Transactions, Budgets, Accounts, Reports,
and Settings in [App.tsx](../../../../apps/mobile/src/App.tsx).

The tab and stack route contracts are in
[navigation/types.ts](../../../../apps/mobile/src/navigation/types.ts).
Settings currently contains management and backup tools in
[SettingsScreen.tsx](../../../../apps/mobile/src/screens/SettingsScreen.tsx).

## Proposed architecture

- Keep React Navigation bottom tabs for the five primary destinations.
- Keep Settings and every existing root stack route in `RootStackParamList`.
- Provide an app-level replacement entry for Settings, such as a workspace/profile control or
  explicit More menu.
- Preserve route names and parameters where existing nested screens navigate directly.
- Keep lower-frequency tools reachable from Settings or their existing relevant parent screens.

## UX direction

- Bottom tab labels stay concise and readable.
- Each primary tab has a 44pt iOS / 48dp Android target.
- Settings is visually discoverable outside the permanent bottom bar.
- A secondary menu or workspace header does not become a competing global action.
- The active tab remains clear without relying on color alone.

## State and recovery

- If the Settings entry is inside a sheet/menu, Cancel/Close preserves the current screen.
- If Settings is inside workspace/profile UI, a back/cancel state must return to the originating
  screen.
- Loading and error states elsewhere must not create alternate navigation controls.

## Accessibility

- Each tab retains an accessibility label and selected state.
- Settings replacement uses a button role and a clear label.
- Reading and focus order match visual order.
- Screen-reader announcement should identify the selected tab.
- Text scaling must not truncate labels or move targets outside safe areas.

## Risks

- Settings discovery may decline if the replacement entry is too subtle.
- Moving Settings could affect existing tests or external navigation assumptions.
- A More sheet could become a second crowded menu.
- Platform conventions differ for tab bars and app-level menus.
- Deep links or state restoration could reference the old Settings tab.

## Task list

1. [001 - Audit navigation routes](tasks/001-audit-navigation-routes.md)
2. [002 - Recompose primary tabs](tasks/002-recompose-primary-tabs.md)
3. [003 - Add Settings entry point](tasks/003-add-settings-entry-point.md)
4. [004 - Add navigation tests](tasks/004-add-navigation-tests.md)
5. [005 - Verify navigation layout](tasks/005-verify-navigation-layout.md)
6. [006 - Complete and archive plan](tasks/006-complete-and-archive-plan.md)

## Acceptance criteria

- **AC1:** Bottom navigation contains only Overview, Transactions, Budgets, Accounts, and Reports.
- **AC2:** Settings remains directly discoverable from app-level UI.
- **AC3:** Every existing lower-frequency feature remains reachable.
- **AC4:** Existing route names and nested navigation remain valid.
- **AC5:** Narrow layouts and text scaling keep labels and targets readable.
- **AC6:** Selected-tab, screen-reader, and back-navigation behavior remains correct.

## Traceability

| Acceptance criterion | Task | Verification |
| --- | --- | --- |
| AC1 | [001 - Audit navigation routes](tasks/001-audit-navigation-routes.md), [002 - Recompose primary tabs](tasks/002-recompose-primary-tabs.md) | Tab navigator test and live screenshot |
| AC2 | [003 - Add Settings entry point](tasks/003-add-settings-entry-point.md) | Settings entry interaction test |
| AC3 | [001 - Audit navigation routes](tasks/001-audit-navigation-routes.md), [003 - Add Settings entry point](tasks/003-add-settings-entry-point.md) | Route inventory and Settings tests |
| AC4 | [001 - Audit navigation routes](tasks/001-audit-navigation-routes.md), [004 - Add navigation tests](tasks/004-add-navigation-tests.md) | Navigation and Settings test suite |
| AC5 | [005 - Verify navigation layout](tasks/005-verify-navigation-layout.md) | Narrow-width, text-scaling, and theme checks |
| AC6 | [004 - Add navigation tests](tasks/004-add-navigation-tests.md), [005 - Verify navigation layout](tasks/005-verify-navigation-layout.md) | Accessibility and back-navigation checks |
