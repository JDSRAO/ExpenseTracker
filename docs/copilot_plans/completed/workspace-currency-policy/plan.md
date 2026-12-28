# Workspace Currency Policy

**Status:** completed

## Goal

Each workspace has exactly one currency. It is chosen when the workspace is created (default INR). Accounts inherit it, and the per-account currency picker is removed. The currency can be changed only while the workspace has no financial records.

## User value

Removes the contradiction between a per-account currency and a workspace reporting currency. Totals, budgets, and reports stay in one currency, and no USD entry is ever summed with INR without a rate.

## Scope

- Workspace creation asks for a name and a currency. The currency defaults to INR.
- A shared currency picker with three quick options (INR, USD, EUR) as a radio group, then the full supported list, with a search field that matches code, name, and symbol.
- Workspace settings shows the currency. It can be changed only when the workspace has no financial records. When it is locked, the row is disabled and shows the reason as text, with a link to the blocking items.
- The account editor no longer shows a currency picker. New accounts use the workspace currency.
- The database owns a guarded `changeWorkspaceCurrency` operation. It re-checks the guard inside the transaction, retags every account in the workspace, updates the workspace, and writes an operation-log entry, all in one transaction.
- A new ADR supersedes ADR 0004 for MVP cross-currency behavior. `docs/accounting-rules.md` (lines 39–40) and `docs/copilot_plans/new/MVP.MD` (line 423) are updated.
- A go/no-go data check runs before any code changes, to count existing workspaces that would be affected.

## Exclusions

- Automatic retagging of existing non-INR workspaces. This is out of scope. The go/no-go check only counts them.
- Multi-currency workspaces and FX conversion inside a workspace. The FX code is kept but is unreachable within one workspace. It is marked dormant, not deleted.
- Import-time currency inference. Imports keep requiring explicit currency and never infer it (AGENTS.md).
- Display formats (date, number grouping, first day of week). These are in [workspace-display-formats](../../new/workspace-display-formats/plan.md).

## Assumptions and open items

- **Financial record** means any of: a posted journal or posting, an opening balance, a transfer, an import commit, a refund link, or a budget. System-generated postings (FX, opening-equity) count. Task 001 writes this definition down and the database package implements it in one function.
- **Locale** is not changed by this plan. Stored `locale` stays as it is (currently `en-IN`). The display-format plan replaces it.
- **Currency list source:** task 001 names the single existing source for the supported-currency list and confirms the minor-unit scale for each currency. Zero-decimal (JPY) and three-decimal (KWD, BHD) currencies must be correct.
- **Existing local data** is unknown until the go/no-go check runs. If the check finds non-INR workspaces with records, that is reported to the user before task 002 starts.

## Current behavior (verified)

- `Workspace.reportingCurrency`: `packages/domain/src/models.ts:11`.
- `createWorkspace` hardcodes INR, `en-IN`, and UTC: `apps/mobile/src/data/sqliteRepository.ts:439-440` and `:519-520`.
- Account currency picker and lock after creation: `apps/mobile/src/screens/AccountEditorScreen.tsx:364-371` and `:383`.
- `ACCOUNT_CURRENCY_OPTIONS`: `apps/mobile/src/data/accounts.ts:67`.
- `updateWorkspace` exists in `packages/database/src/repository.ts` (around line 841) but is not exposed by the mobile repository.
- Currency checks for budgets: `packages/database/src/repository.ts` (around lines 733 and 3708).
- Currency symbols exist only for INR, USD, and EUR: `apps/mobile/src/data/money.ts`.
- Cross-currency rule: `docs/adrs/0004-multi-currency.md` and `docs/accounting-rules.md:39-40`.
- ADR numbering: `0005-correction-and-deletion.md` already exists, so the new record is **ADR 0007**, not 0005.

## Proposed architecture and ownership

- **Domain:** currency code and scale helpers. No new behavior beyond what exists.
- **Database (`@expense/database`):** owns `hasFinancialRecords(workspaceId)`, used by both the status query and the guarded change. It owns the atomic change.
- **Mobile data layer:** exposes `getCurrencyChangeStatus(workspaceId)` and `changeWorkspaceCurrency(workspaceId, currency)`. Screens render results and do no money logic.
- **Operation log:** new entry type `workspace.currency_changed`, recording the old and new currency and the number of retagged accounts.
- **Durable schema:** no new tables. The currency change updates existing rows, so no migration is needed. Task 002 confirms this.

## Data flow

Settings → `getCurrencyChangeStatus` → if unlocked, picker → confirm → `changeWorkspaceCurrency` → in one transaction: re-check no financial records, update workspace currency, retag all accounts, write operation-log entry → reload settings and account lists.

## UX flow and states

- **Create workspace:** name (required) and currency (default INR, radio group plus search). Submit creates the workspace.
- **Settings, unlocked:** "Currency" row with a "Change" action. Opens the picker, then a confirmation that states how many accounts will be retagged.
- **Settings, locked:** row disabled. Text reads "Currency is locked because this workspace has N financial records." A "View blocking items" link is shown. The control is not hidden.
- **Loading:** status query shows a text loading state.
- **Error:** if the change fails, nothing changes. An error message explains that and offers retry.
- **Success:** the new currency shows in settings, the account list, and reports.
- **Picker:** INR, USD, and EUR as a radio group. A search field filters the full list. An empty search result shows "No currencies match" text. Each option has an accessible label that includes the code and name.

## Risks and mitigations

- **Race between check and write:** the guard is re-checked inside the transaction (task 002 test).
- **Hidden mismatch in old data:** the guard blocks any change when a record exists, so no mismatch can be created by this change.
- **Existing tests use cross-currency accounts** (for example around `packages/database/src/__tests__/repository.test.ts:2316`). They are listed in task 002 as known changes.
- **Wrong minor-unit scale** for JPY or KWD: tested in task 003.

## Privacy, offline, and accessibility

- Local-only. No network calls.
- Picker: screen-reader labels, touch targets of at least 44pt, locked reason as text, not color alone.

## Ordered tasks

1. [001 - Confirm policy and run go/no-go check](tasks/001-confirm-policy-and-go-no-go.md). Depends on: none.
2. [002 - Guard and atomic currency change in the database](tasks/002-guard-and-atomic-currency-change.md). Depends on: 001. Reason: the guard definition and currency source come from 001.
3. [003 - Expose currency change in the mobile repository](tasks/003-expose-currency-change-in-mobile-repository.md). Depends on: 002. Reason: the mobile layer wraps the database operation.
4. [004 - Build the shared currency picker](tasks/004-shared-currency-picker.md). Depends on: 001. Reason: needs the currency source. Parallel with 002 and 003 (no shared files).
5. [005 - Workspace creation and settings currency UI](tasks/005-workspace-creation-and-settings-ui.md). Depends on: 003, 004.
6. [006 - Remove the account currency picker](tasks/006-remove-account-currency-picker.md). Depends on: 003. Parallel with 005 (different screens).
7. [007 - Record ADR 0007 and update docs](tasks/007-record-adr-and-update-docs.md). Depends on: 002, 005, 006. Reason: the ADR describes the shipped behavior.
8. [008 - Verify and archive plan](tasks/008-verify-and-archive-plan.md). Depends on: 001–007.

## Acceptance criteria and traceability

| ID | Criterion | Tasks | Verification |
| --- | --- | --- | --- |
| AC-A1 | Creating a workspace stores the chosen currency, defaulting to INR. | 004, 005 | Mobile test for create flow; `pnpm --filter @expense/mobile test` |
| AC-A2 | Change is allowed only when there are no financial records, including budgets. | 002, 003 | Database invariant tests; `pnpm --filter @expense/database test` |
| AC-A3 | A successful change retags every account and writes one operation-log entry, atomically. | 002 | Database test with forced failure mid-transaction leaves no partial state |
| AC-A4 | A record posted just before the change blocks it (guard re-checked in the transaction). | 002 | Database race-order test |
| AC-A5 | Account editor no longer offers a currency picker; new accounts use the workspace currency. | 006 | Mobile test |
| AC-A6 | Picker supports quick options, full list, and search by code, name, and symbol; INR, USD, EUR and a zero-decimal and three-decimal currency are correct. | 003, 004 | Picker tests; `pnpm --filter @expense/ledger test` for scale |
| AC-A7 | Locked state shows the reason as text and links to blocking items; no hidden or color-only control. | 005 | Mobile test for locked state |
| AC-A8 | ADR 0007, accounting rules, and MVP document match shipped behavior. | 007 | Manual doc review in task 007 |
| AC-A9 | Go/no-go count of affected existing workspaces is recorded before code changes. | 001 | Recorded result in task 001 |

Full validation before archive: `pnpm test:accounting`, `pnpm typecheck`, `pnpm lint`.
