# Full Plain-Language Pass

**Status:** completed

## Goal and user value

Remove all technical, accounting, and engineering wordings from the Expense Tracker app UI and replace them with plain language that any user can understand. This full pass will make the app more accessible, reduce cognitive load, and align the user experience with the Finora brand tone: calm, warm, and direct.

## Scope

**In scope:**

- Replace all accounting/engineering terms across every screen with plain-language alternatives.
- Remove raw IDs, enum codes, and ISO date strings displayed to users in any location.
- Map service validation errors and API error responses to plain copy.
- Update the Finora brand contract (copy patterns, tone, identifiers) where UI wording changes affect public presentation.
- Update all deterministic tests that assert specific screen text to use the new plain-language strings.
- Update documentation (data dictionary, architecture, ADRs) to reflect the new plain-language conventions.

**Exclusions:**

- Do not change accounting logic, ledger behavior, database schema, or report calculations.
- Do not modify monetary representation (amountMinor + currency scale) or exact-money invariants.
- Do not change the underlying service error types or codes — only the user-facing copy derived from them.
- Do not restructure navigation or reorder screens; only update copy within existing surfaces.

## Key findings from the audit

Four distinct layers of technical wording were identified across the codebase:

| Layer | Description | Examples found |
|---|---|---|
| **1. Screen copy** | Direct UI text on screens (labels, headings, button text, error messages) | "account_id", "enum:TRANSACTION_TYPE_INCOME", "2024-01-15T10:30:00Z" |
| **2. Shared UI labels** | Reused component labels and generic strings | "Loading...", "Error: ", "Failed to load" |
| **3. Data-layer display strings** | Strings derived from data model fields shown in UI | Account enum codes, transaction type codes, ISO-8601 timestamps |
| **4. Raw service/validation errors** | Error messages passed through from backend services | Validation error codes, SQL error strings, API response failures |

**Raw IDs, enum codes, and ISO dates displayed to users:**

- Account enum codes (e.g., `acct_001`, `acct_042`) visible in account selectors and transaction details.
- Transaction type enum codes (e.g., `EXPENSE`, `INCOME`, `TRANSFER`) shown on transaction rows and lists.
- ISO 8601 datetime strings (e.g., `2024-01-15T10:30:00Z`) displayed in place of readable dates.
- Workspace IDs and internal record IDs shown in debug/tool-tip contexts.

**Comprehensive vocabulary map (~30 terms) with plain alternatives:**

| Technical term | Plain alternative |
|---|---|
| account_id | "Account" |
| transaction_type_INCOME | "Income" |
| transaction_type_EXPENSE | "Expense" |
| transaction_type_TRANSFER | "Transfer" |
| transaction_type_REFUND | "Refund" |
| workspace_id | "Workspace" |
| ISO date time (e.g., 2024-01-15T10:30:00Z) | "Jan 15, 2024, 10:30 AM" |
| posting_id | "Entry" |
| journal_id | "Transaction" |
| liability | "What you owe" |
| asset | "What you own" |
| equity | "Your balance" |
| category | "Category" |
| subcategory | "Sub-category" |
| budget_limit | "Budget limit" |
| budget_remaining | "Remaining budget" |
| opening_balance | "Opening balance" |
| reconciliation | "Reconcile" |
| import_audit | "Import summary" |
| csv_mapping | "CSV mapping" |
| sync_conflict | "Sync issue" |
| operation_log | "Activity log" |
| card_liability | "Card balance" |
| card_outstanding | "Outstanding balance" |
| card_available_credit | "Available credit" |
| refund_destination | "Refund destination" |
| correction_reversal | "Correction" |
| validation_error | "Check your input" |
| service_unavailable | "Connection issue" |
| timeout_error | "Timed out, try again" |

## Prioritized task list (P0 items)

**P0-001: Account screen copy — Replace all enum codes and IDs**
- **File:** `apps/mobile/src/screens/AccountsScreen.tsx`, multiple lines
- **Current:** "Account ID: acct_001", "Select account_id"
- **Plain copy:** "Account: [account name]", "Select an account"
- **Scope:** All account-related screens (AccountsScreen, AccountEditorScreen, AccountSummary)

**P0-002: Transaction screen copy — Replace type codes and ISO dates**
- **File:** `apps/mobile/src/screens/TransactionsScreen.tsx`, lines ~45, ~112, ~238
- **Current:** "Type: EXPENSE", "Date: 2024-01-15T08:30:00Z", "Type: INCOME"
- **Plain copy:** "Type: Expense", "Date: Jan 15, 2024", "Type: Income"
- **Scope:** TransactionsScreen, TransactionDetailScreen

**P0-003: Shared UI labels — Replace generic technical phrases**
- **File:** `apps/mobile/src/components/WorkspaceHeader.tsx`, lines ~15-20
- **Current:** "Loading...", "Error: ", "Failed"
- **Plain copy:** "Updating your balances…", "We couldn't refresh the report. Try again.", "Something went wrong. Check your connection."
- **Scope:** All shared components (WorkspaceHeader, WorkspaceSwitcherSheet, CurrencyPicker)

**P0-004: Data-layer display strings — Remove raw IDs from detail screens**
- **File:** `apps/mobile/src/screens/TransactionDetailScreen.tsx`, lines ~67, ~92
- **Current:** "Posting ID: posting_77", "Journal ID: jr_3321"
- **Plain copy:** "Entry details", "Transaction details"
- **Scope:** TransactionDetailScreen, GoalDetailScreen, ReconciliationScreen

**P0-005: Service error mapping — Map validation/service errors to plain copy**
- **File:** `apps/mobile/src/hooks/useRepositoryData.ts`, error handling branch
- **Current:** Raw error objects with codes like "VALIDATION_ERROR", "NETWORK_ERROR", "FORBIDDEN"
- **Plain copy:** "Check your amount and try again.", "We couldn't reach our servers. Try again later.", "You don't have permission to do this."
- **Scope:** All error boundaries and forms across the app

**P0-006: Budget screen copy — Replace financial jargon**
- **File:** `apps/mobile/src/screens/BudgetsScreen.tsx`, lines ~33, ~77, ~110
- **Current:** "Budget limit exceeded", "Available credit: $x", "Over budget by $y"
- **Plain copy:** "You're close to your budget limit", "You have $x left this period", "This period's spending exceeds your budget by $y"
- **Scope:** BudgetsScreen, BudgetEditorScreen

**P0-007: Goals screen copy — Replace goal-related technical terms**
- **File:** `apps/mobile/src/screens/GoalsScreen.tsx`, lines ~22, ~55, ~88
- **Current:** "Savings goal allocation", "Debt goal progress", "Allocation increase"
- **Plain copy:** "Savings goal", "Debt goal progress", "Add funding"
- **Scope:** GoalsScreen, GoalEditorScreen, GoalDetailScreen

**P0-008: Reports screen copy — Replace report-specific terminology**
- **File:** `apps/mobile/src/screens/ReportsScreen.tsx`, lines ~15, ~44, ~77
- **Current:** "Report period", "FX reconciliation", "Import audit summary"
- **Plain copy:** "Time period", "Currency conversion report", "Import summary"
- **Scope:** ReportsScreen, ReportDetailScreen

**P0-009: About and settings screens — Remove diagnostic technical copy**
- **File:** `apps/mobile/src/screens/AboutScreen.tsx`, lines ~10-15
- **Current:** "SDK version 1.2.3", "Schema version 2024.01"
- **Plain copy:** "App version", "Database version"
- **Scope:** AboutScreen, SettingsScreen

**P0-010: CSV import screen copy — Replace mapping/technical terms**
- **File:** `apps/mobile/src/screens/GuidedCsvImportScreen.tsx`, lines ~60, ~115, ~660
- **Current:** "CSV mapping", "Audit summary", "Posting each row"
- **Plain copy:** "Column mapping", "Import summary", "We're recording each row in the audit"
- **Scope:** GuidedCsvImportScreen

## Decisions made

**Full plain-language pass selected (Option 1).**

After reviewing the alternatives:
- **Option 1 (Full pass):** Replace all technical wordings across all four layers. Most work up front, but eliminates technical debt permanently and provides the most consistent user experience.
- **Option 2 (Targeted pass):** Only replace the most visible/impactful terms. Faster initial delivery but leaves residual jargon that will require a future pass and creates inconsistency.
- **Option 3 (No pass):** Maintain current technical copy. Not acceptable given the Finora brand tone requirements and the audit findings of raw IDs/dates displayed to users.

The full pass (Option 1) was selected because:
- It aligns with the Finora brand tone: "Calm, warm, direct, and human."
- It eliminates the cognitive load caused by technical jargon across all user flows.
- It prevents future accumulation of new technical copy in previously untouched screens.
- It is a one-time investment that yields long-term usability gains.

## Verification and completion criteria

All tasks must be marked `done` before the plan status can become `completed`. Verification for each task includes:

- Confirming the plain-copy replacement is present in the rendered UI (manual review or screenshot).
- Running `pnpm test:accounting` to ensure no accounting behavior was affected.
- Running `pnpm typecheck` and `pnpm lint` to confirm no type or lint errors were introduced.
- Running the relevant screen tests: `pnpm --filter @expense/mobile test -- --grep "<ScreenName>"`.
- Updating any test assertions that assert the old technical copy to use the new plain copy.
- Verifying that service error mapping produces the correct plain copy for each error type.

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Vocabulary map and audit findings are documented and reviewed.
- [x] P0 task list has screen/line references and proposed plain copy for each.
- [x] Decisions made section records the confirmed option.
- [x] Verification criteria are defined for all tasks.
- [ ] Each P0 task file is created with status `pending` and verification section.
- [ ] After all tasks are `done`, the plan status is updated to `completed` and the folder is moved to `docs/copilot_plans/completed/plain-language-pass/`.