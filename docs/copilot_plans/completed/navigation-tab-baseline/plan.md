# Navigation Tab Baseline

**Status:** completed

## Goal and user value

Remove the Overview tab, whose content overlaps with Reports. Establish a tab baseline of Reports, Transactions, Budgets, Accounts, and Workspace, so users reach each area without duplicate screens.

## Scope

- Remove the `Dashboard` (Overview) tab and `DashboardScreen` from navigation.
- Reorder the tab bar to Reports, Transactions, Budgets, Accounts, Workspace. Reports is the initial route.
- Add a Workspace tab, last in the bar. Tapping it opens the workspace switcher sheet and does not remain selected.
- Show a `FloatingActionButton` (navigates to `FastEntry`) on Reports, Transactions, Budgets, and Accounts.
- Move the "Available to spend" hero from Overview to Budgets. It reads the existing repository value `DashboardView.remainingBudgetLabel`.
- Update tests and documentation that reference Overview.

## Explicit exclusions

- Settings stays outside the tab bar. It remains reachable from the switcher sheet's settings control.
- Recent transactions list is dropped (user decision). Transactions already lists transactions.
- No change to accounting, ledger, or repository calculation of `remainingBudgetLabel`.
- No UI money calculation.
- No edits to `docs/roadmap.md` in this plan, and no edits to completed plans under `docs/copilot_plans/completed/`.

## Assumptions and decisions

- Overview's period controls (This month / Last month / Custom) are replaced by Reports' period filter. Confirmed by the user.
- The FAB is shown on the four content tabs plus Reports. Confirmed by the user.
- The Workspace tab reuses the switcher sheet; it does not introduce a new workspace screen.

## Current behavior (verified)

- [App.tsx](../../../../apps/mobile/src/App.tsx) lines 116–120: `Dashboard` route with `tabBarLabel: "Overview"`, first in the tab order.
- [DashboardScreen.tsx](../../../../apps/mobile/src/screens/DashboardScreen.tsx): contains the "Available to spend" hero, period selector, and recent transactions; has a `FloatingActionButton` at line 402.
- [TransactionsScreen.tsx](../../../../apps/mobile/src/screens/TransactionsScreen.tsx) line 346: has a `FloatingActionButton`.
- [ReportsScreen.tsx](../../../../apps/mobile/src/screens/ReportsScreen.tsx): no FAB.
- [WorkspaceHeader.tsx](../../../../apps/mobile/src/components/WorkspaceHeader.tsx): owns the switcher `Modal` in local state (`open`), so it is not reusable from a tab.
- [navigation/types.ts](../../../../apps/mobile/src/navigation/types.ts) line 5: `Dashboard: undefined`.
- Budgets and Accounts currently have no FAB.

## Architecture and ownership

- Owning package: `apps/mobile` (`@expense/mobile`). No domain, ledger, or database package changes.
- Switcher sheet: extracted to a shared `WorkspaceSwitcherSheet` component, used by both the header pill and the Workspace tab.
- Tab routing: `Tabs` in `App.tsx` defines order and initial route. The Workspace tab's `tabPress` listener calls `preventDefault()` and opens the sheet.
- Money: "Available to spend" is rendered from the repository-provided label only.
- Durable schema or ADR effects: none expected.

## UX flow and states

- Launch: user lands on Reports.
- Tab bar: Reports, Transactions, Budgets, Accounts, Workspace.
- Workspace tab: tap opens the switcher sheet over the current screen. Dismiss returns to the previously selected tab. Create, select, and settings actions behave as they do from the header pill.
- FAB: visible on the four content tabs, opens FastEntry.
- Budgets: shows "Available to spend" with the existing repository value. Loading, empty, and error states follow the existing Overview recovery copy, adjusted to the Budgets context.

## Risks

- Five tab labels at large font scale may truncate or cramp (`tabBarItemStyle` uses `minWidth: 0`).
- FABs may overlap the tab bar or the last list item on small screens.
- Users who looked for available money on Overview must find it on Budgets.
- Tests that assume a Dashboard route will fail until updated.

## Ordered tasks and dependencies

1. [001 - Extract workspace switcher sheet](tasks/001-extract-workspace-switcher-sheet.md). No prerequisites.
2. [002 - Reorder tabs and remove Overview](tasks/002-reorder-tabs-and-remove-overview.md). No prerequisites.
3. [003 - Add Workspace tab](tasks/003-add-workspace-tab.md). Depends on 001 (reuses the sheet) and 002 (tab list).
4. [004 - Relocate available-to-spend hero to Budgets](tasks/004-relocate-available-to-spend.md). Depends on 002 (Overview removed, so the content has a new home).
5. [005 - Add FAB to primary tabs](tasks/005-add-fab-to-primary-tabs.md). Depends on 002 (final tab set).
6. [006 - Update tests and docs](tasks/006-update-tests-and-docs.md). Depends on 001–005. Covers test updates only.
7. [007 - Update relevant documentation](tasks/007-update-relevant-documentation.md). Depends on 001–006, so docs describe the final behavior and tests.
8. [008 - Verify and archive plan](tasks/008-verify-and-archive-plan.md). Depends on 001–007.

Parallel groups: 001 and 002 can run in parallel. 004 and 005 can run in parallel after 002 completes. Both touch `App.tsx` only lightly, so coordinate edits to that file.

## Traceability

| Acceptance criterion | Tasks | Verification |
| --- | --- | --- |
| AC1: Tab bar order is Reports, Transactions, Budgets, Accounts, Workspace; Reports is initial | [002](tasks/002-reorder-tabs-and-remove-overview.md), [003](tasks/003-add-workspace-tab.md) | `App.navigation.test.tsx` assertions on tab order and initial route |
| AC2: Workspace tab opens the switcher and does not stay selected | [001](tasks/001-extract-workspace-switcher-sheet.md), [003](tasks/003-add-workspace-tab.md) | `App.navigation.test.tsx` tabPress test; `WorkspaceHeader.test.tsx` sheet tests |
| AC3: FAB opening FastEntry on Reports, Transactions, Budgets, Accounts | [005](tasks/005-add-fab-to-primary-tabs.md) | Screen tests asserting FAB label and navigation target |
| AC4: No Overview route, label, or screen remains | [002](tasks/002-reorder-tabs-and-remove-overview.md), [006](tasks/006-update-tests-and-docs.md) | `pnpm --filter @expense/mobile test`; grep for `Dashboard`/`Overview` in `apps/mobile/src` |
| AC5: "Available to spend" on Budgets with unchanged repository value | [004](tasks/004-relocate-available-to-spend.md) | `BudgetsScreen` test with fixture label |
| AC6: Switcher behavior identical from header pill and Workspace tab | [001](tasks/001-extract-workspace-switcher-sheet.md), [003](tasks/003-add-workspace-tab.md) | `WorkspaceHeader.test.tsx` and sheet tests |
| AC7: Five tab labels readable at large font scale | [002](tasks/002-reorder-tabs-and-remove-overview.md) | Layout test in `layoutVerification.test.ts` |
| Relevant documentation reflects the new tabs, FABs, and hero location | [007](tasks/007-update-relevant-documentation.md) | Review of each listed doc against shipped behavior; no remaining Overview tab references in current docs |
| Plan archived only after audit | [008](tasks/008-verify-and-archive-plan.md) | Status audit before move |

## Verification commands

- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`
- `pnpm --filter @expense/mobile test`
