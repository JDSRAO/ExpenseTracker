**Status:** completed

# Reports and Goals Navigation

## Goal

Make Goals a first-class bottom-tab destination and turn Reports into the primary analytical
surface for accounts and categories. Reuse existing ledger-derived report contracts and preserve
account and category management in Workspace Settings.

## User value

Users can reach Goals in one tap, understand account and category trends from Reports, open
dedicated account analysis views, and navigate directly to existing account or category
management workflows.

## Scope

- Replace the Accounts bottom tab with Goals while retaining exactly five tabs.
- Keep Reports, Transactions, Budgets, Goals, and Workspace as bottom-tab destinations.
- Replace the existing Reports quick-report layout with a realistic analytical landing layout:
  Account tile, Category tile, and a compact financial report list.
- Add a dedicated Account analysis root-stack screen with segmented Balances and Spending views.
- Reuse existing `ACCOUNT_BALANCE`, `ACCOUNT_ACTIVITY`, `CATEGORY`, and source-account spending
  data contracts.
- Add direct Manage accounts and Manage categories navigation to existing screens.
- Preserve shared period and filter behavior, exact report values, exports, loading, empty,
  unavailable, retry, and workspace-switch behavior.
- Update navigation and mobile layout tests.

## Explicit exclusions

- No accounting, journal, posting, currency, or goal-domain behavior changes.
- No account or category data-model changes.
- No migration or durable schema changes.
- No tablet rail/drawer redesign unless a later plan approves it.
- No changes to existing account/category creation or editing semantics.
- No changes to report calculation rules or the existing export envelope.

## Assumptions

- The mockup totals and names are representative only.
- Account tile summaries come from existing repository/report views.
- Account balances are current ledger-derived state and are not described as period-end balances.
- Spending by account is period-derived and follows the currently selected report period.
- Account activity is included in the dedicated screen only by reusing existing account activity
  data where that view is useful; it does not introduce new accounting behavior.
- The existing Reports filter sheet is the source of truth for date and filter state.

## Alternatives considered

1. **Six-tab layout**
   - Keeps Accounts and adds Goals, but compresses labels and targets on phone widths.
2. **Keep Accounts and add a Goals shortcut**
   - Minimal navigation change, but Goals remains harder to discover and Accounts stay less
     semantically separated from account analysis.
3. **Replace Accounts with Goals and keep account/category analysis only inside Reports**
   - This is the selected direction. It preserves a five-tab model and cleanly separates
     management from analysis.

## Current behavior

The bottom tabs currently contain Reports, Transactions, Budgets, Accounts, and Workspace in
[App.tsx](../../../../apps/mobile/src/App.tsx).

The route contracts are in
[navigation/types.ts](../../../../apps/mobile/src/navigation/types.ts).

Reports currently renders a selected report hero, quick-report choices, advanced choices, filter
sheet, exact summary, chart, and exports in
[screens/ReportsScreen.tsx](../../../../apps/mobile/src/screens/ReportsScreen.tsx).
The quick choices include Cash flow, Category spending, Budget vs actual, Account balances,
and Card outstanding.

Accounts currently combine management information with a current-month spending chart in
[screens/AccountsScreen.tsx](../../../../apps/mobile/src/screens/AccountsScreen.tsx).
Goal navigation is already a root-stack route implemented in
[screens/GoalsScreen.tsx](../../../../apps/mobile/src/screens/GoalsScreen.tsx).

Workspace Settings already navigates to the existing Accounts, Categories, and Goals destinations
in [screens/WorkspaceSettingsScreen.tsx](../../../../apps/mobile/src/screens/WorkspaceSettingsScreen.tsx).

The reporting package already defines account balance, account activity, category, and other report
contracts in [packages/reporting/src/index.ts](../../../../packages/reporting/src/index.ts).

## Proposed architecture

- React Navigation remains the navigation owner. `TabsParamList` replaces `Accounts` with `Goals`.
- `Goals` renders the existing `GoalsScreen` directly.
- `RootStackParamList` gains an `AccountAnalysis` route with optional initial segment parameters.
- The Reports tab owns only navigation and presentation. It calls existing repository/report
  methods and renders the returned exact values and chart presentations.
- The dedicated Account analysis screen owns the Balances/Spending/Activity segment state and
  calls existing report/repository contracts. It does not calculate money or classification rules.
- Account and Category tile "Manage" actions route to the existing `WorkspaceSettings` destination
  or direct existing management routes, preserving current CRUD behavior.
- No database or reporting schema changes are needed for the navigation draft.

## UX direction

The Reports landing screen follows the approved mock:

- Workspace header remains present.
- A compact page title and period/filter action appear below the header.
- Two first-class tiles occupy the upper analytical area:
  Accounts and Categories.
- Account tile copy distinguishes current balances from period spending.
- Category tile copy describes the selected period.
- Account and Category tiles expose working Manage secondary actions.
- A compact Financial reports section follows for Cash flow, Budget vs actual, and other reports.
- `View all` or the existing advanced-report affordance exposes the remaining reports.
- Bottom navigation remains a stable five-destination bar.

## State and recovery

- Loading: show one report loading state, not independent decorative placeholders.
- Empty: explain that no matching posted data exists and offer filter or management recovery.
- Requires data: explain that a workspace has no relevant report data.
- Service error: preserve report choices and filters, show the existing typed recovery action,
  and retry only report loading.
- Export unavailable: explain unavailable web/export state or missing report data.
- Workspace switch: reset stale selected report/segment state and reload for the new workspace.
- Archived account/category: preserve history in reports and label the management object as
  archived where relevant.
- Navigation cancellation: existing management and filter flows return to the originating screen.

## Accessibility

- Tile titles and values use readable labels and accessible roles.
- Selected segments and tabs must not rely on color alone.
- Account and Category values keep currency context and exact text.
- Touch targets meet at least 44pt iOS / 48dp Android for navigation and actions.
- Labels reflow for large text and remain visible on narrow screens.
- Reading order is header, period/filter, Account tile, Category tile, report list.
- Screen readers can reach management actions without relying on visual layout.

## Risks

- Replacing Accounts with Goals can reduce account-management discovery.
- Account balance summaries and spending summaries can be mistaken for the same meaning.
- A dedicated Account analysis route can lose filters or stale data during workspace switching.
- A tile summary may show totals before the detailed report has loaded or may imply period data.
- Moving existing chart surfaces can create duplicate reports if the old Accounts screen remains
  unchanged.
- Device-only layout issues may remain if native verification is unavailable.

## Task list

1. [001 - Update navigation contracts](tasks/001-update-navigation-contracts.md)
2. [002 - Build Reports landing layout](tasks/002-build-reports-landing-layout.md)
3. [003 - Build Account analysis screen](tasks/003-build-account-analysis-screen.md)
4. [004 - Link report management actions](tasks/004-link-report-management-actions.md)
5. [005 - Add report states and recovery](tasks/005-add-report-states-and-recovery.md)
6. [006 - Add focused navigation and report tests](tasks/006-add-focused-navigation-and-report-tests.md)
7. [007 - Verify responsive and native behavior](tasks/007-verify-responsive-and-native-behavior.md)
8. [008 - Complete and archive plan](tasks/008-complete-and-archive-plan.md)

## Acceptance criteria

- **AC1:** Bottom navigation contains exactly Reports, Transactions, Budgets, Goals, and Workspace.
- **AC2:** The Goals tab opens the existing Goals screen and remains stable across workspace changes.
- **AC3:** Reports shows distinct Account and Category tiles with concise, currency-aware summaries.
- **AC4:** Account tile navigation opens a dedicated Account analysis screen.
- **AC5:** Account analysis provides separate Balances and Spending views and reuses existing data
  contracts.
- **AC6:** Manage accounts/categories opens the existing management destinations directly.
- **AC7:** Reports preserves period/filter/export behavior and does not duplicate the old Accounts
  spending chart.
- **AC8:** Loading, empty, unavailable, retry, and archived states are usable and accessible.
- **AC9:** Narrow, wide, large-text, keyboard/focus, and screen-reader behavior remains usable.

## Traceability

| Acceptance criterion | Task | Verification |
| --- | --- | --- |
| AC1-AC2 | [001](tasks/001-update-navigation-contracts.md), [006](tasks/006-add-focused-navigation-and-report-tests.md) | Navigation route tests and layout invariants |
| AC3-AC4 | [002](tasks/002-build-reports-landing-layout.md), [003](tasks/003-build-account-analysis-screen.md) | Reports and Account analysis component tests |
| AC5 | [003](tasks/003-build-account-analysis-screen.md), [006](tasks/006-add-focused-navigation-and-report-tests.md) | Report contract mocks and segment tests |
| AC6 | [004](tasks/004-link-report-management-actions.md), [006](tasks/006-add-focused-navigation-and-report-tests.md) | Direct navigation tests |
| AC7 | [002](tasks/002-build-reports-landing-layout.md), [005](tasks/005-add-report-states-and-recovery.md) | Filter/export and workspace-switch tests |
| AC8 | [005](tasks/005-add-report-states-and-recovery.md), [006](tasks/006-add-focused-navigation-and-report-tests.md) | Loading/empty/error state tests |
| AC9 | [007](tasks/007-verify-responsive-and-native-behavior.md) | Mobile layout and native verification checklist |
