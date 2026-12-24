**Status:** completed

# Settings, Editors, and Safe Areas

## Goal

Improve the app's Settings, account editing, budget editing, About information, licensing disclosure,
and full-screen system-area behavior without changing financial rules or ledger data.

## User value

- Settings is easier to scan through grouped, purpose-specific sections.
- Accounts and budgets have focused create/edit screens instead of inline cards.
- Users can identify the app version and build and find licensing information.
- Unsaved editor changes are protected from accidental dismissal.
- Notification, status, gesture, and navigation areas do not cover app content.

## Scope

- Add app-root safe-area and system-bar handling.
- Categorize Settings navigation and controls.
- Add an About stack route with marketing version, build number, local-data disclosure, and
  licensing information.
- Add separate account create/edit stack routes.
- Add separate budget create/edit stack routes.
- Warn before discarding unsaved account or budget editor changes.
- Add focused navigation, rendering, behavior, and layout tests.

## Explicit exclusions

- No account or budget schema, migration, ledger, report, or currency behavior changes.
- No changes to account classifications or account-currency restrictions.
- No changes to budget amount-minor arithmetic, period rules, rollover, or refund attribution.
- No cloud, authentication, privacy-control, support, or external website destinations unless
  real repository destinations already exist.
- No roadmap status change.

## Assumptions

- Marketing version and build number are build metadata, not durable app entities.
- Unsaved editors warn on all close paths and preserve field values for "Keep editing."
- Archive actions stay in account/budget list screens.
- Settings remains an existing root-stack route.
- Existing repository create/update methods and validation remain authoritative.

## Alternatives considered

1. **Keep forms inline**
   - Lower navigation change, but list screens remain cluttered and editor back behavior is harder
     to make consistent.
2. **Create a generic editor shell only**
   - Reuses more UI code, but account and budget contracts differ enough to justify typed,
     separate routes.
3. **Separate account/budget routes plus centralized app safety**
   - Best fit: focused workflows, existing repository contracts, and app-wide safe-area reuse.

Recommended: separate typed editor routes plus centralized app-root safe-area handling.

## Current behavior

The bottom navigation and stack routes are registered in
[App.tsx](../../../../apps/mobile/src/App.tsx). Route parameters are declared in
[navigation/types.ts](../../../../apps/mobile/src/navigation/types.ts).

Settings is currently a dense single screen in
[SettingsScreen.tsx](../../../../apps/mobile/src/screens/SettingsScreen.tsx). Account create/edit
forms open inline in [AccountsScreen.tsx](../../../../apps/mobile/src/screens/AccountsScreen.tsx),
and budget create/edit forms open inline in
[BudgetsScreen.tsx](../../../../apps/mobile/src/screens/BudgetsScreen.tsx).

The shared mobile [Screen component](../../../../packages/ui/src/components.tsx) delegates to
safe-area handling. The workspace header already uses runtime insets for its modal sheet.

## Proposed architecture

- Mobile owns navigation and route state only.
- Existing account and budget repository methods perform domain validation and persistence.
- Existing exact-minor-unit and ledger-derived services remain authoritative; React Native screens
  only collect and render fields.
- `RootStackParamList` gains typed About and editor routes.
- About metadata is read from Expo/native app configuration or platform APIs, with a clear
  unavailable-build fallback.
- Licensing data is maintained in mobile resources or a generated inventory consumed by the About
  screen; no external service is required.
- Safe areas are supplied at the app root and applied consistently by shared screen, modal, tab,
  header, and scroll container code.

## UX direction

Settings is a scanable index with:

- Preferences
- Data and financial setup
- Import and backup
- About

Backup/restore remains visually separated and keeps its current validation, destructive confirmation,
and recovery behavior.

Account and budget editors use native stack screens with clear titles and pinned, reachable Save
and Cancel actions where the platform conventions support it. Save remains disabled while pending
and explains the pending state through accessible text. Repository failures preserve entered values
and adjacent errors.

Unsaved changes trigger an accessible confirmation with **Keep editing** and **Discard changes**.
No warning appears after successful save or when the draft is unchanged.

## State and recovery

- Account and budget loading/empty/error states remain in list screens.
- Editor prefill failures show a recoverable error and do not overwrite existing data.
- Save failure keeps the draft and entered values.
- Cancel/back/system-back routes use the same unsaved-change confirmation.
- Restore and archive confirmations retain existing destructive behavior and explanations.
- About version/build metadata uses a visible fallback rather than invented values.

## Accessibility

- Controls have button roles, meaningful accessible names, and selected/value states where relevant.
- Field errors are adjacent to fields and announced with an alert role.
- Unsaved-change, archive, and restore confirmations use clear consequence copy.
- Dynamic text and 200% text scaling must keep essential actions reachable.
- Touch targets remain at least 44pt iOS / 48dp Android.
- Reading and focus order follows visual order.
- Status, notification, gesture, and navigation areas remain separate from active content.

## Risks

- Native build metadata may differ between Expo configuration and platform build files.
- Licensing inventories can become stale unless generated or reviewed with dependency changes.
- An app-wide safe-area change can alter every full-screen and modal layout.
- Inline-form removal can leave stale tests or direct navigation assumptions.
- Unsaved-change interception must also cover Android hardware back and route changes.

## Task list

1. [001 - Establish safe-area shell](tasks/001-establish-safe-area-shell.md)
2. [002 - Categorize Settings and add About](tasks/002-categorize-settings-and-add-about.md)
3. [003 - Add account editor route](tasks/003-add-account-editor-route.md)
4. [004 - Add budget editor route](tasks/004-add-budget-editor-route.md)
5. [005 - Verify mobile layout and accessibility](tasks/005-verify-mobile-layout-and-accessibility.md)
6. [006 - Complete and archive plan](tasks/006-complete-and-archive-plan.md)

## Acceptance criteria

- **AC1:** App content is clear of status, notification, cutout, gesture, and navigation areas.
- **AC2:** Settings is grouped into Preferences, Data and financial setup, Import and backup, and
  About without changing existing working destinations.
- **AC3:** About shows the marketing version and build number when available, a local-data
  disclosure, and licensing information.
- **AC4:** Account create/edit use a dedicated typed route and preserve existing account validation
  and immutable type/classification/currency restrictions. Existing account type, classification,
  and currency render as read-only values in edit mode.
- **AC5:** Budget create/edit use a dedicated typed route and preserve exact-minor-unit, period,
  rollover, and refund-attribution behavior.
- **AC6:** Unsaved account/budget changes warn on Cancel, Back, gesture, route, and system-back
  close attempts; Keep editing preserves values and Discard changes removes only the draft.
- **AC7:** Save, loading, validation, failure, success, and disabled states are accessible.
- **AC8:** Focused tests, workspace verification, and recorded device checks pass or have a
  repository-specific documented blocker.

## Traceability

| Acceptance criterion | Tasks | Verification |
| --- | --- | --- |
| AC1 | [001](tasks/001-establish-safe-area-shell.md), [005](tasks/005-verify-mobile-layout-and-accessibility.md) | Safe-area tests, layout checks, and device/emulator verification |
| AC2 | [002](tasks/002-categorize-settings-and-add-about.md) | Settings navigation/render tests |
| AC3 | [002](tasks/002-categorize-settings-and-add-about.md) | About metadata/license tests and route test |
| AC4 | [003](tasks/003-add-account-editor-route.md), [005](tasks/005-verify-mobile-layout-and-accessibility.md) | Account editor tests and mobile suite |
| AC5 | [004](tasks/004-add-budget-editor-route.md), [005](tasks/005-verify-mobile-layout-and-accessibility.md) | Budget editor tests, invariant checks, and mobile suite |
| AC6 | [003](tasks/003-add-account-editor-route.md), [004](tasks/004-add-budget-editor-route.md), [005](tasks/005-verify-mobile-layout-and-accessibility.md) | Unsaved-change tests and back-navigation checks |
| AC7 | [002](tasks/002-categorize-settings-and-add-about.md), [003](tasks/003-add-account-editor-route.md), [004](tasks/004-add-budget-editor-route.md), [005](tasks/005-verify-mobile-layout-and-accessibility.md) | Focused mobile tests and accessibility review |
| AC8 | [005](tasks/005-verify-mobile-layout-and-accessibility.md), [006](tasks/006-complete-and-archive-plan.md) | Required commands and status audit |
