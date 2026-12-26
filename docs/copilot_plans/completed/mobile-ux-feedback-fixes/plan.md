# Mobile UX Feedback Fixes

**Status:** completed

Status lifecycle: `planned` → `in_progress` (first task started) → `completed` (task 009 audit
passed and folder archived). Task statuses: `pending` → `in_progress` → `done`, or `blocked` with a
reason in the task file.

## Goal

Fix six tester-reported issues and add two spending charts, so budget creation is protected from
duplicates, headers and navigation are consistent, and the Accounts and Reports screens show
clearer spending summaries.

## User value

- Testers stop creating duplicate budgets by tapping Save repeatedly.
- Add Account and Add Budget keep the native back arrow, matching the rest of the app.
- Stack screens show one title, in the header.
- Transactions lines up with the other tabs.
- Account rows get a clear, tappable actions menu.
- Accounts and Reports show spending at a glance.

## Scope

1. Budget name uniqueness: case-insensitive, per workspace, archived budgets excluded, enforced on
   create and on edit (excluding the budget being edited).
2. Budget editor: inline duplicate error, double-submit guard, and a success toast or snackbar,
   then back navigation.
3. Account and Budget editors: restore the native back arrow; keep the in-form Cancel button and
   the unsaved-changes guard.
4. Remove duplicate in-body titles on stack screens where the native header already shows the same
   screen title: Settings, Workspace settings, About, Categories, Payment modes, Savings and debt
   goals, and Recurring transactions. Tabs keep their in-body titles.
5. Transactions top offset aligned with the other tabs.
6. Accounts list rows with an ellipsis that opens a bottom sheet with "View account summary" and
   "Reconcile account". The summary opens a new read-only Account summary screen.
7. Accounts horizontal bar chart with legend at the top: expenses per source account.
8. Reports Category section: pie chart with legend at the top, reusing the donut chart.

## Exclusions

- No roadmap edits (`docs/roadmap.md`).
- No change to posted journal or posting immutability.
- No money arithmetic in UI code; charts render ledger or report results only.
- No change to the Categories, Payment modes, or other settings routes beyond removing the
  duplicate in-body title.
- No new reports beyond the two charts above.

## Current behavior (verified)

- `createBudget` in [repository.ts](../../../../packages/database/src/repository.ts) (around line
  703) has no name uniqueness check. The budget name is stored only in `payload`.
- [BudgetEditorScreen.tsx](../../../../apps/mobile/src/screens/BudgetEditorScreen.tsx) overrides the
  header with a custom Cancel (`headerBackVisible: false`), and saves with no success feedback. The
  `saving` flag disables the button only after the first tap.
- [AccountEditorScreen.tsx](../../../../apps/mobile/src/screens/AccountEditorScreen.tsx) lines
  192–193 hide the back arrow and set a custom `headerLeft`.
- [CategoriesScreen.tsx](../../../../apps/mobile/src/screens/CategoriesScreen.tsx) line 213 and
  [WorkspaceSettingsScreen.tsx](../../../../apps/mobile/src/screens/WorkspaceSettingsScreen.tsx)
  repeat the native header title in the body.
- [TransactionsScreen.tsx](../../../../apps/mobile/src/screens/TransactionsScreen.tsx) line 209 uses
  the default padded `Screen`. Accounts, Budgets, and Reports use `padded={false}`.
- [AccountsScreen.tsx](../../../../apps/mobile/src/screens/AccountsScreen.tsx) expands rows inline
  with summary and reconcile actions.
- Existing charts: `ReportBarChart` and `ReportDonutChart` in
  [reportPresentation.tsx](../../../../packages/ui/src/reportPresentation.tsx).
- Existing bottom-sheet pattern: `Modal` in
  [WorkspaceSwitcherSheet.tsx](../../../../apps/mobile/src/components/WorkspaceSwitcherSheet.tsx).
- Report kinds are defined in [reports.ts](../../../../packages/ledger/src/reports.ts). Report
  builders live in [reporting/src/index.ts](../../../../packages/reporting/src/index.ts).
  `ACCOUNT_ACTIVITY` (`generateAccountActivityReport`) returns net activity per account, not expenses
  per source account, so it cannot feed the Accounts chart as is.
- The Category section already renders `ReportBarChart` in
  [ReportsScreen.tsx](../../../../apps/mobile/src/screens/ReportsScreen.tsx) (around lines 796–816).
  `ReportDonutChart` is exported from `packages/ui` but no screen uses it yet.

## Decisions

- **Feedback:** add a minimal toast in `packages/ui`, shown for 4 seconds (Material guidance for a
  short message without an action). It is hosted once at the app root in `App.tsx`, above the
  navigation stack, and exposed through a `showToast` context. The budget editor calls
  `showToast` and then goes back, so the toast stays visible on the list screen. Duplicate errors
  stay inline on the name field.
- **Accounts chart data:** add a source-account expense aggregate in `packages/reporting`, built from
  ledger postings. It sums expense outflows per source account, excludes income and transfers, and
  stays deterministic and tested. The UI renders its result and computes no totals.
- **Transactions offset:** accept code-based verification now. The fix uses `padded={false}` and
  restores the bottom inset that `padded` previously provided. A device measurement or the tester
  screenshot is a follow-up check and not a blocker.
- **Category section:** the donut replaces the bar chart in the Category section, so only one chart
  is rendered there.
- **Account actions:** a new `AccountActionsSheet` component in `apps/mobile/src/components/`,
  modelled on `WorkspaceSwitcherSheet`. No shared sheet abstraction.
- **View account summary (option B):** a new read-only `AccountSummary` stack screen, registered in
  `App.tsx` with params `{ accountId }`. It is a new route, not an edit mode of `AccountEditor`.
  "Reconcile account" navigates to the existing `"Reconciliation"` route with `{ accountId }`.
- **Duplicate titles:** only stack screens whose native title matches the in-body title are changed.
  Categories keeps the native title "Manage categories" as the single title. Tabs are unchanged.
- **Duplicate check:** follow the in-memory precedent used for payment-mode names
  (`packages/database/src/repository.ts` around lines 396–408). Load the workspace's active budgets,
  compare trimmed, lowercased names, and exclude the budget being edited. No schema change.

## Assumptions and open questions

- The Transactions offset gap is inferred from code (`min(insets.top, spacing.lg)`) and is not yet
  measured on a device. This is accepted as code-based verification; a device check is a follow-up.
- `Budget.name` is confirmed at `packages/domain/src/models.ts:174`.

## Architecture and data flow

- Repository (`packages/database`) owns the duplicate check and throws `ConflictError`.
- Editor (`apps/mobile`) maps `ConflictError` to an inline field error.
- Reporting (`packages/reporting`) owns the new source-account expense aggregate, built on ledger
  postings.
- Mobile screens render report results and the `packages/ui` chart primitives and toast.
- Navigation: remove `headerBackVisible: false` and custom `headerLeft` from both editor screens.
  Keep `usePreventRemove` so the discard guard still runs on native back.

## UX flow and states

- Budget editor: Save disabled while saving; inline error under the name field on duplicate; toast
  or snackbar on success, then back.
- Accounts: each row shows its name and balance, with an ellipsis button (accessible label
  "Account actions"). Tapping it opens a bottom sheet with "View account summary", "Reconcile
  account", and "Cancel". "View account summary" opens the read-only Account summary screen, which
  has loading, error, and loaded states and a native back arrow.
- Accounts chart: loading, empty ("No expenses in this period"), and loaded states; legend lists
  each account with its amount.
- Reports category pie: loading, empty, and loaded states; legend lists each category with its
  amount and percentage.

## Risks

- Restoring native back may bypass `usePreventRemove`. Task 003 and task 002 must cover the
  unsaved-changes path.
- The in-memory duplicate check loads all active budgets per save. Budget counts per workspace are
  small, so this is acceptable; revisit if counts grow.
- The new bottom sheet needs accessibility checks (focus, screen reader labels).
- The Transactions fix is verified in code only. If the tester's screenshot still shows a gap, a
  follow-up task will measure on device and adjust the offset.

## Ordered tasks

1. [001 - Enforce budget name uniqueness](tasks/001-enforce-budget-name-uniqueness.md). No
   prerequisites.
2. [002 - Budget editor feedback and back arrow](tasks/002-budget-editor-feedback-and-back.md).
   Depends on 001: the inline error depends on the `ConflictError` contract.
3. [003 - Restore account editor back arrow](tasks/003-restore-account-editor-back.md). No
   prerequisites.
4. [004 - Remove duplicate stack titles](tasks/004-remove-duplicate-stack-titles.md). No
   prerequisites.
5. [005 - Align Transactions offset](tasks/005-align-transactions-offset.md). No prerequisites.
6. [006 - Account actions menu and account summary](tasks/006-account-actions-menu.md). Depends on
   002 (both edit `App.tsx`).
7. [007 - Accounts spending bar chart](tasks/007-accounts-spending-bar-chart.md). Split into two
   steps: the reporting aggregate (no screen file, can start early) and the chart UI in
   `AccountsScreen.tsx`, which starts only after 006 is merged.
8. [008 - Category spending pie chart](tasks/008-category-spending-pie-chart.md). No
   prerequisites.
9. [009 - Verify and archive plan](tasks/009-verify-and-archive-plan.md). Depends on 001–008.

Parallel groups: {001, 003, 004, 005, 008, 007 data step}. Task 002 waits for 001. Task 006 waits
for 002, because both edit `App.tsx`. Task 007 UI waits for 006, because both edit
`AccountsScreen.tsx`.

## Traceability

| AC | Description | Tasks | Verification |
|---|---|---|---|
| AC1 | Duplicate budget name rejected, case-insensitive, workspace-scoped, on create and edit | 001, 002 | Repository tests, editor test |
| AC2 | Repeated Save taps create one budget | 002 | Editor test |
| AC3 | Success toast or snackbar, then back | 002 | Editor test |
| AC4 | Native back arrow on Add Account and Add Budget; Cancel and discard guard kept | 002, 003 | Editor tests, manual check |
| AC5 | Single title on each stack screen with a matching native header (see scope item 4) | 004 | Screen tests, audit record |
| AC6 | Transactions top alignment matches other tabs | 005 | Code review and layout test (device check is a follow-up) |
| AC7 | Account actions menu reachable by screen reader; summary and reconcile routes work | 006 | Mobile test |
| AC8 | Accounts and Reports charts with legends matching ledger totals | 007, 008 | Ledger and mobile tests |
