# Workspace settings redesign

**Status:** completed

## Goal

Make the Workspace settings screen a list of notification-style rows (icon, title, live summary, chevron). Move opening balance and archive into the account and budget editors. Replace the switcher's "Settings" button with a gear icon.

## User value

Settings are easier to scan. Each row shows its current state, so users do not need to open a screen to learn what it contains.

## Scope

- [WorkspaceSettingsScreen.tsx](../../../../apps/mobile/src/screens/WorkspaceSettingsScreen.tsx): rows grouped Money (Accounts, Budgets, Goals), Setup (Categories, Payment modes, Recurring), and Planning (Reconciliation). Each row shows a summary such as "2 accounts · 1 liability". A separate 44dp `+` button sits beside Accounts and Budgets. The header gear (from [WorkspaceHeader.tsx](../../../../apps/mobile/src/components/WorkspaceHeader.tsx)) opens App settings. The inline opening-balance and archive controls are removed.
- [AccountEditorScreen.tsx](../../../../apps/mobile/src/screens/AccountEditorScreen.tsx), edit mode only:
  - Opening balance section for ASSET and LIABILITY accounts. Amount is required and non-zero, and date is required. It is disabled with a reason when there is no single active EQUITY account, when the amount is zero, or when the draft is dirty.
  - Archive account action with the disclosure "Archive hides this account from new entries and lists. Existing transactions and reports are kept."
- [BudgetEditorScreen.tsx](../../../../apps/mobile/src/screens/BudgetEditorScreen.tsx), edit mode only: archive budget action with the same disclosure pattern, disabled while the draft is dirty.
- [WorkspaceHeader.tsx](../../../../apps/mobile/src/components/WorkspaceHeader.tsx): the "Settings" button in the switcher modal becomes a gear (`accessibilityLabel="Open App settings"`).

## Explicit exclusions

- No changes to `packages/database` or `packages/ledger`. Archive behavior stays as it is today.
- No new posting-based archive block.
- Card statements stay reachable only from Accounts ([AccountsScreen.tsx](../../../../apps/mobile/src/screens/AccountsScreen.tsx)).
- No "needs attention" card or new data layer.

## Assumptions and open questions

- `repository.setOpeningBalance`, `repository.archiveAccount`, and `repository.archiveBudget` exist in [types.ts](../../../../apps/mobile/src/data/types.ts) and are used by the current Workspace screen. No repository changes are needed.
- `setOpeningBalance` rejects a zero amount, rejects non-asset and non-liability accounts, and requires exactly one active EQUITY account in the workspace ([sqliteRepository.ts](../../../../apps/mobile/src/data/sqliteRepository.ts), around line 2845).
- `archiveAccount` and `archiveBudget` in [repository.ts](../../../../packages/database/src/repository.ts) (around lines 801 and 960) do not check for postings. The disclosure copy must describe this behavior accurately.
- The "Active workspace" block (workspace name and currency) stays on the screen as a summary line at the top. It is not a row.
- The "App scope" group, with its "App settings" button, is removed. The header gear already opens App settings, so the button would duplicate it. This is an assumption the user should confirm.
- No open questions remain beyond that confirmation.

## Current behavior

- Bottom tabs: Dashboard, Transactions, Budgets, Accounts, Reports ([App.tsx](../../../../apps/mobile/src/App.tsx)).
- Workspace settings is a stack route.
- The switcher modal in [WorkspaceHeader.tsx](../../../../apps/mobile/src/components/WorkspaceHeader.tsx) has a "Settings" button (`accessibilityLabel="Open Settings"`).
- Opening balance and archive exist only in [WorkspaceSettingsScreen.tsx](../../../../apps/mobile/src/screens/WorkspaceSettingsScreen.tsx).
- Both editors use `usePreventRemove` for unsaved-change handling ([AccountEditorScreen.tsx](../../../../apps/mobile/src/screens/AccountEditorScreen.tsx), [BudgetEditorScreen.tsx](../../../../apps/mobile/src/screens/BudgetEditorScreen.tsx)).

## Architecture and ownership

- All changes are in `apps/mobile`. Money formatting and validation stay in the existing helpers (`validateOpeningBalance` in [accounts.ts](../../../../apps/mobile/src/data/accounts.ts)). No arithmetic is added to React Native components.
- No schema, migration, ADR, or sync changes.

## UX flow and states

- **Workspace settings:** rows show loading, empty (no accounts yet), and loaded summaries. A row failure shows a retry message in that row.
- **Account editor, opening balance:** disabled states carry reasons. Errors from `setOpeningBalance` appear inline and do not clear the form.
- **Archive:** a confirmation dialog states the disclosure, then the action runs. Failures show an error alert with the message from the repository.
- **Gear:** opens App settings. Its accessibility label names the destination.

## Accessibility

- Each row is one button with a full label, for example "Accounts, 2 accounts, 1 liability".
- The `+` is a separate button with its own label.
- Icons are decorative. The gear has a label.
- Disabled reasons are exposed as text, not only as color.

## Risks

- Two entry points for each action during the transition.
- Archive keeps existing transactions and reports, so the disclosure must not overstate what archive does.

## Ordered tasks

1. [001 - Add account opening balance section](tasks/001-add-account-opening-balance-section.md)
2. [002 - Add account archive action](tasks/002-add-account-archive-action.md)
3. [003 - Add budget archive action](tasks/003-add-budget-archive-action.md)
4. [004 - Redesign workspace settings rows](tasks/004-redesign-workspace-settings-rows.md)
5. [005 - Replace switcher settings button with gear](tasks/005-replace-switcher-settings-with-gear.md)
6. [006 - Update tests and validate](tasks/006-update-tests-and-validate.md)
7. [007 - Archive workspace settings redesign plan](tasks/007-archive-workspace-settings-redesign-plan.md)

### Dependencies

- 002 depends on 001 because both change `AccountEditorScreen.tsx`.
- 004 depends on 001, 002, and 003, because inline controls are removed only after the editors support them.
- 006 depends on 001 through 005.
- 007 depends on 001 through 006.
- 003 and 005 have no dependencies and can run in parallel with the account editor work.

## Traceability

| ID | Acceptance criterion | Tasks | Verification |
|---|---|---|---|
| AC-1 | Opening balance is disabled with a reason when no single EQUITY account exists, the amount is zero, or the draft is dirty | 001, 006 | Account editor test |
| AC-2 | Account and budget archive show the disclosure and require confirmation | 002, 003, 006 | Editor tests |
| AC-3 | Workspace rows show live summaries and open their screens | 004, 006 | Workspace settings test |
| AC-4 | Each row is one labeled button; `+` is a separate labeled button | 004, 006 | Workspace settings test using label queries |
| AC-5 | The switcher gear opens App settings | 005, 006 | Header test |
| AC-6 | Card statements remain reachable only from Accounts | 004, 006 | Workspace settings test confirms no card statements row |

## Feature-level acceptance criteria

All AC-1 through AC-6 pass, and the verification commands below succeed.

## Verification commands

- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`
