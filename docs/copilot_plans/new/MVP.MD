Build an offline-first Expense Tracker mobile application for Android and iOS.

First inspect the existing repository. Preserve useful code and configuration. If the repository is empty, initialize the implementation. Do not merely provide architectural advice: create working code, tests, documentation, scripts, and configuration.

# Confirmed product decisions

- Mobile application: React Native for Android and iOS.
- Preferred stack: Expo with TypeScript.
- Monorepo: pnpm workspaces plus Turborepo.
- Persistence: SQLite, with a local repository abstraction and typed query layer.
- MVP connectivity: fully local and usable without internet.
- Sync: do not implement a live cloud backend in the MVP, but design and expose an upgrade-ready sync adapter. Do not show misleading sync controls.
- Workspace model: single user, with multiple independent personal workspaces on one device.
- Accounting authority: double-entry ledger.
- Financial correctness, atomicity, recovery, testability, and data integrity take priority over visual polish.
- Delivery: produce a production-quality MVP foundation first, followed by an explicit roadmap and partial implementation of the remaining modules where safe. Clearly mark every roadmap item as implemented, stubbed, or planned.
- The complete requested product surface must remain represented in domain models, navigation, documentation, and an implementation roadmap.
- Make conservative implementation decisions for unspecified details, document them in ADRs, and do not stop to ask questions unless a decision would be impossible to reverse safely.

# Product goal

Create a polished personal finance application for users without accounting knowledge. Behind a simple interface, maintain an auditable financial ledger that correctly supports expenses, income, refunds, splits, transfers, credit-card liabilities, multiple currencies, recurring transactions, budgets, reports, CSV import, exports, backups, and future synchronization.

The app must remain fully usable offline. Network access must never be required for local transaction entry, viewing balances, reporting, import, or export.

# Monorepo structure

Use a structure similar to:

- apps/mobile
- packages/domain
- packages/ledger
- packages/database
- packages/import-export
- packages/reporting
- packages/validation
- packages/ui
- packages/sync-contracts
- tooling
- docs
- tests

Keep domain and accounting logic independent from React Native. Do not place financial calculations directly in UI components.

Use strict TypeScript. Define package boundaries and dependency direction. Prefer small, testable modules over a single application package.

# Core domain model

Every durable business record must have:

- UUID generated locally
- workspaceId
- createdAt
- updatedAt
- optional archived/deleted metadata where needed
- schemaVersion or event version
- source and correlation IDs where relevant
- sync metadata prepared for a future adapter

Use UTC ISO timestamps for persistence. Preserve the user-selected local calendar date separately for financial transactions.

Represent money as integer minor units, never JavaScript floating-point values. Store:

- amountMinor
- currency ISO 4217 code
- scale/decimal information when the currency requires it
- optional original currency and reporting-currency amounts
- exchangeRate as an exact decimal/rational-compatible representation

Reject invalid currency codes, non-finite numbers, unsupported scales, negative amounts in fields that must be positive, and timestamps or UUIDs that fail validation.

# Ledger model

Implement a double-entry journal as the authoritative source of truth.

Minimum concepts:

- Account
- LedgerAccount
- JournalEntry
- JournalPosting
- Transaction
- TransactionSplit
- RefundRelation
- Transfer
- RecurringRule
- Reconciliation
- ExchangeRate
- Workspace

A journal entry must:

- belong to one workspace
- contain at least two postings
- balance exactly in the entry's functional/reporting currency
- be recorded atomically
- retain original-currency values on postings
- be immutable after posting

Edits to posted data must create reversal and replacement entries or append an auditable correcting event. Never overwrite historical accounting postings silently. Transaction UI state and journal history must remain traceable.

Account classifications must include at least:

- ASSET
- LIABILITY
- INCOME
- EQUITY
- EXPENSE

User-facing account types must map to classifications:

- Cash -> asset
- Savings -> asset
- Current -> asset
- Digital wallet -> asset
- Credit card -> liability
- Other types only through explicit classification

An account balance must derive from:

- opening balance posting
- all posted journal postings affecting that account
- optional reconciliation adjustments
- workspace and “as of” date boundaries

Do not maintain a duplicate mutable balance as the source of truth. If cached balances are introduced, add invalidation and tests proving they agree with the ledger.

# Mandatory accounting rules

## Income

Income transaction:

- Debit the receiving asset account.
- Credit the applicable income account.
- Assign only an income category.
- Count the transaction as income in reports.

## Expense

Expense transaction:

- Debit the applicable expense account/category allocation.
- Credit the paying asset or credit-card liability account.
- Assign only an expense category.
- Count the transaction as expense in reports.

## Split transaction

Support multiple category allocations for one transaction.

- All split amounts must add exactly to the transaction total.
- A split may not mix incompatible income and expense category types.
- The parent transaction remains traceable to one payer and one logical user action.
- Reports allocate amounts according to splits.
- A zero-value or negative split is invalid.

## Internal transfer

A transfer between two user accounts must be atomic.

Same-currency transfer:

- Credit source asset.
- Debit destination asset.
- Never classify it as income or expense.
- Exclude it from cash-flow income/expense totals except dedicated transfer-flow reports.

Cross-currency transfer:

- Preserve both source and destination original amounts.
- Require an explicit exchange rate for execution.
- Balance the journal in the workspace reporting currency.
- Post foreign-exchange differences to a documented FX gain/loss equity or expense classification.
- Never invent an exchange rate silently.

Transfer fee:

- Record the fee as a separate expense posting.
- Do not make the fee part of the destination transfer amount.
- Atomically post all transfer and fee entries.

An incomplete, failed, or interrupted transfer must not leave one side changed.

## Refund

A refund is a reversal relationship, not ordinary income unless the user explicitly records unrelated income.

- Link the refund to the original purchase/income transaction and affected splits.
- Reverse the original expense and restore the receiving asset or reduce the correct card liability.
- Preserve partial-refund support.
- Prevent the refunded amount from exceeding the original refundable amount in original currency.
- Correct historical category and budget impacts according to a documented refund-date versus original-transaction-date report policy. Provide both policies where reporting requires.
- If a purchase refund is deposited as cash, do not count it as income.
- A refund of a credit-card purchase first reduces the card liability.
- For settled credit-card purchases already repaid, record the resulting card credit or bank deposit explicitly.

## Credit-card purchase

- Debit expense/category postings.
- Credit the linked credit-card liability account.
- Increase outstanding liability.
- Reduce available credit.
- Do not reduce the linked bank/cash account.

## Credit-card repayment

- Debit the credit-card liability.
- Credit the paying asset account.
- Never create a second expense.
- Support partial and full repayments.
- Exclude repayments from expense, income, budget, and category-spending totals.
- Reject or warn when repayment exceeds the supported outstanding balance or correctly create a statement credit according to the selected behavior.

## Credit-card interest and fees

- Debit credit-card interest or fee expense.
- Credit the credit-card liability.
- Count as expenses and budget-relevant items.
- Support late fees separately from interest.

## Opening balances

Create opening-balance journal postings as of an explicit date against an opening-balance equity account. Never treat them as income or expense.

# Transaction management

Support:

- UUID
- currency
- created and updated timestamps
- financial date
- expense, income, transfer, repayment, refund, and adjustment types
- details/notes
- one or more category allocations
- amount
- payment mode
- account and optional destination account
- merchant/description search
- create, view, edit correction, archive/delete policy, duplicate, and history
- search, filters, sorting, and pagination
- custom date ranges
- account, category, payment-mode, currency, and transaction-type filters
- splits
- refunds and payment/refund relationships
- transaction audit history
- recurring transaction rules

Deleting a posted transaction must require a reversible documented policy. Prefer reversal plus tombstone over physical deletion.

# Recurring transactions

Support:

- daily, weekly, monthly, and yearly rules
- selected weekdays and month-day behavior
- end by date or occurrence count
- local-calendar scheduling
- next-occurrence preview
- paused and ended state
- generated transaction provenance
- duplicate/idempotent generation
- behavior for missed dates
- month-end and invalid-date handling
- daylight-saving-safe local date calculations

Never silently mutate historical posted transactions when a rule changes.

# Account management

Fields:

- id
- name
- type
- classification
- currency
- opening balance
- opening-balance date
- description
- active status
- created and updated timestamps
- optional credit-card reference

Features:

- multiple accounts per workspace
- default Cash account in new workspaces
- current and historical balances
- balance calculation
- transaction history
- filtering
- transfers
- opening-balance adjustments
- reconciliation state and difference
- archive/inactivate without deleting financial history
- account currency must be preserved

# Category management

Support:

- income and expense category types
- parent and child hierarchy — implemented in the [subcategory management plan](../completed/subcategory-management/plan.md)
- custom categories
- colors and accessible icons
- active/inactive state
- category-specific reporting
- multiple allocations through transaction splits
- reparenting safety and circular-reference prevention

Reject incompatible category types.

Seed editable common defaults for income and expenses, localized for neutral English initially.

# Payment modes

Payment mode is independent from account.

Seed:

- Cash
- UPI
- Debit card
- Credit card
- Net banking
- Bank transfer
- Digital wallet
- Other

Allow custom active/inactive payment modes. An account may be used with multiple modes. Payment mode does not override account classification or ledger behavior.

# Credit-card module

Credit-card fields:

- id and name
- linked liability account
- issuer
- credit limit
- currency
- billing-cycle start and end
- statement-generation day
- payment-due day
- minimum-payment percentage or exact amount

Features:

- purchases
- outstanding balance
- available credit
- statement generation
- statement balance snapshots
- minimum-payment calculation
- due dates
- partial and full repayments
- interest
- late-payment fees
- refunds
- recurring scheduled reminders
- upcoming dues
- statement and repayment history

A credit card must not duplicate its account balance. Derive card state from the linked liability ledger account plus statement metadata.

Add extensive accounting tests for:

- purchase
- partial payment
- full payment
- refund before repayment
- refund after repayment
- partial refunds
- interest
- late fees
- split purchases
- over-limit transactions
- cross-currency behavior
- statement balance immutability
- same transaction posted twice
- payment failure followed by retry

# Budgets

Support:

- overall and category budgets
- monthly, weekly, yearly, and custom periods
- rollover
- warning and exceeded thresholds
- workspace, category, amount, currency, start/end dates, active state, and period type

Calculations must:

- count only expense postings
- exclude transfers and card repayments
- account for refunds, voids, corrections, and split allocations
- preserve original currency and convert consistently to budget currency
- support actual expenditure, remaining amount, utilization percentage, and overspending
- define and document whether refunds reduce the original period or refund period

# Dashboard

Build a polished, accessible dashboard containing:

- total income
- total expenses
- net cash flow
- net worth
- asset balances
- liability balances
- card outstanding
- remaining budgets
- category expenditure
- monthly trends
- recent transactions

Controls:

- workspace selector
- date range selector
- reporting currency (one per workspace, shown read-only once financial records exist)
- account and category filters
- card/account drilldowns

Every number must be derived from the ledger or a validated read model regenerated from it. Never let dashboard components calculate competing accounting rules.

# Reports

Implement or define typed report contracts for:

- income
- expenses
- cash flow
- account balance
- account activity
- category
- payment mode
- budget versus actual
- credit-card outstanding
- net worth
- currency exposure
- monthly comparison
- yearly comparison

Every report supports:

- custom dates
- workspace and account filters
- category filters
- currency selection
- original and converted amounts
- report-generation timestamp
- filter summary
- empty data state

Make report parameters serializable for reuse by CSV, XLSX, PDF, and future sync/back-end use.

# CSV import

Implement a guided, resumable CSV import workflow:

1. Select a file locally.
2. Detect encoding and delimiter where possible.
3. Preview rows.
4. Map source columns.
5. Configure date format.
6. Configure decimal separator, grouping, sign conventions, and currency.
7. Map categories and accounts.
8. Detect duplicate candidates.
9. Validate all rows.
10. Display errors and warnings by row.
11. Confirm only valid rows.
12. Import atomically or in retry-safe batches.
13. Produce a detailed import summary and audit trail.

Support:

- arbitrary column order and naming
- quoted delimiters and multiline fields
- multiple currencies
- positive/negative conventions
- debit/credit column variants
- custom date formats
- validation without silent row loss
- partial acceptance with explicit skipped-row reporting
- idempotent retry with stable import batch and source-row IDs
- bank-format adapters behind an ImportAdapter interface

No invalid row may be silently ignored. Never infer a missing currency or account without explicit mapping.

# Export, backup, and restore

Support:

- CSV transaction export
- XLSX export
- PDF reports
- full workspace export
- complete user-data export
- encrypted or clearly labeled unencrypted backup
- validated restoration

Backups must preserve:

- UUIDs and relationships
- ledger postings
- transactions and splits
- accounts and credit cards
- categories and payment modes
- budgets
- exchange rates
- recurring rules
- import audit records
- workspace metadata
- schema version and checksums

Validate a backup in a staging store before replacing any local data. Preview migration warnings. Restore atomically. Never overwrite a current dataset with a malformed backup. Include compatibility/version handling.

# Future sync contract

Implement a concrete sync boundary, even though no remote provider is used in the MVP.

The local data layer should support:

- append-only operation log or equivalent change feed
- globally stable IDs
- revision and schema versions
- device/client identity
- tombstones
- idempotency keys
- dependency ordering
- pending change queue
- retry state
- conflict metadata
- full snapshot/bootstrap
- explicit push/pull interfaces
- no direct network references in domain modules

Document a recommended server-authoritative, operation-level sync protocol. Define conflict behavior per entity, especially for editing ledger-affecting data. Prefer accounting corrections and immutable entries over last-write-wins for posted finance data. Do not overwrite a posted journal solely based on timestamps.

Provide a disabled/no-network adapter and mocks proving the adapter contract is testable.

# Offline and data safety

- All important workflows must work with the network disabled.
- Use SQLite transactions for every multi-row financial operation.
- Run journal invariant checks inside a transaction before commit.
- Add crash/retry tests for imports, transfers, restores, recurring generation, and card payments.
- Keep a migration history.
- Never reset or silently discard user data during migration.
- Use application-level backup checksums and verify schema integrity.
- Give recoverable errors with useful next actions.

# UX and accessibility

Build:

- bottom navigation: Dashboard, Transactions, Budgets, Accounts, Reports, Settings
- fast transaction entry
- workspace switching
- search and filtering
- light and dark themes
- responsive mobile and tablet layouts
- loading, empty, validation, confirmation, and error states
- safe currency formatting
- clear liability and available-credit language
- screen-reader labels, keyboard/focus support, adequate contrast, and scalable text
- accessible destructive-action confirmation
- intuitive terminology with optional educational explanations
- no accounting jargon required for routine entry

Do not ship placeholder buttons. A control must work, explain why it is unavailable, or be omitted.

# Testing

Add unit, integration, migration, and end-to-end test layers.

Accounting invariant tests must prove that:

- every journal balances
- opening balance affects only account equity state
- transfers net to zero in financial income/expense
- cross-currency transfers preserve both sides
- transfer fees post as expenses
- card purchases increase liabilities
- repayments reduce liabilities without additional expenses
- refunds do not inflate income
- splits always total exactly
- category type restrictions hold
- budget totals correctly handle refunds and repayments
- dashboard and reports use the same ledger-derived values
- account history and balance reconcile
- duplicate imports and retries are idempotent
- interrupted batch operations roll back
- backup restoration validates before commit

Use deterministic fixtures and a test database. Do not rely only on screenshots.

# AI harness configuration

Add repository guidance for both GitHub Copilot and OpenCode:

- `.github/copilot-instructions.md`
- `AGENTS.md`
- concise architecture guidance
- authoritative accounting rules
- package boundaries
- testing commands
- migration rules
- common prompt/task examples
- instructions not to recalculate money in UI code
- instructions not to use floating-point values for money
- instructions to preserve ledger immutability
- instructions to add tests with accounting behavior changes
- instructions to update ADRs and documentation when accounting assumptions change

Keep these files factual, concise, and subordinate to the source-of-truth documentation.

# Documentation

Create:

- README with setup, commands, architecture, and limitations
- local development guide
- accounting-rules document
- data dictionary
- schema/migration guide
- import format and adapter guide
- report definitions and formulas
- backup and restore guide
- future sync protocol design
- ADRs for local storage, double-entry accounting, monetary representation, multi-currency treatment, deletion/correction policy, and refund-date semantics
- MVP/roadmap document covering every requested feature and current implementation state

# Delivery phases

## Phase 1: MVP foundation

Implement end to end:

- monorepo tooling and mobile shell
- SQLite schema and migrations
- workspaces
- accounts and default Cash account
- expense and income entry
- double-entry journal
- category and payment-mode management
- transaction list, detail, history, search, filters, and sort
- internal transfers
- split transactions
- refunds
- account balances and history
- basic credit-card purchase and repayment accounting
- basic dashboard
- core reports
- CSV import/export
- local backup and validated restore
- light/dark themes
- tests proving all accounting invariants above
- future sync contracts without cloud dependencies

## Phase 2

Implement:

- full credit-card statement module
- interest and late fees
- due-date reminders
- reconciliation workflows
- recurring transaction generation
- complete budget system — implemented in the [budget workflows plan](../completed/budget-workflows/plan.md)
- advanced reports
- XLSX and PDF export
- richer dashboard analytics
- bank-specific import adapters

## Phase 3

Implement or fully specify:

- optional cloud synchronization
- authentication
- encrypted remote backup
- conflict-resolution UX
- multi-device deployment
- shared workspaces only as an explicitly separate future product decision
- performance and scalability improvements

Do not fake future phase features in the shipped UI.

# Definition of done

The repository must install, lint, type-check, test, and build using documented commands. Include a repeatable accounting test command. The mobile app must launch and support the Phase 1 workflow on a fresh database.

After implementation:

- summarize implemented, partially implemented, and planned features
- list any remaining financial or schema decisions
- provide exact commands for setup, development, testing, and builds
- report test results
- do not claim a feature works unless it has executable validation