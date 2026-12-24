# MVP roadmap and implementation status

**Live status:** 18 completed / 13 planned

This is the canonical MVP roadmap and implementation-status index. Update it whenever a plan moves
between `planned`, `in progress`, `completed`, or `archived`, and whenever an implemented feature
changes the roadmap summary. Keep plan status consistent with the plan's own `Status` field and
archive location. Completed plans must link to `docs/copilot_plans/completed/`, not
`docs/copilot_plans/new/`.

## Roadmap matrix

Status legend: **implemented** = executable and covered by validation; **stubbed** = contract or
non-functional shell is present; **planned** = specified only and not represented as a working UI
control.

### Phase 1

| Surface | Status | Delivery note |
| --- | --- | --- |
| Monorepo, Expo shell, bottom navigation | implemented | pnpm + Turborepo + strict TS |
| Workspaces | implemented | local repositories, switching, and default Personal workspace |
| Accounts, categories, payment modes | implemented | account, category, and payment-mode lifecycle flows are implemented locally; account edit exposes only mutable fields and keeps type, classification, and currency read-only |
| Income, expense, transaction history | implemented | atomic double-entry mobile workflow |
| Splits | implemented | executable ledger contract and mobile split workflow |
| Transfers, fees, cross-currency preservation | implemented | atomic ledger batch and guided mobile workflow |
| Refunds and corrections | implemented | linked partial/full split refunds; issuer credits post to the original card liability or deposits to the selected asset; original-period attribution is default with refund-date option; corrections currently support single-split transactions |
| Card purchase/repayment | implemented | linked liability ledger, mobile purchase/repayment entry, history, outstanding, and available credit |
| Account balances, dashboard, core reports | implemented | ledger-derived |
| CSV import/export | implemented | guided local CSV import, durable row audit/retry, and mobile CSV export |
| Backup and restore | implemented | unencrypted versioned ZIP export/share with media, legacy JSON compatibility, staged media restore, and confirmed destructive replacement |
| Themes/accessibility | implemented | mobile design system and semantic labels |
| Future sync boundary | implemented | durable local queue and disabled no-network adapter |
| Database crash/retry/recovery integrations | implemented | additive migration integrity, typed recovery states, retry-safe provider initialization, focused database/mobile tests, web verification; native-device end-to-end verification remains planned |

### Phase 2

| Surface | Status |
| --- | --- |
| Full card statements and due-date history; interest/fees UI; local reminder status | partial - statement history and Android reminder scheduling implemented; iOS remains out of scope |
| Reconciliation workflow | implemented |
| Recurring rule generation and missed-date UX | planned |
| Budget rollout and management workflow | implemented |
| Advanced reports and richer dashboard | implemented |
| XLSX/PDF export | implemented |
| Bank-specific import adapters | planned |
| Repeat past transaction | planned |
| Saved CSV import profiles | implemented |
| Transaction receipt attachments | implemented |
| On-device privacy controls | planned |
| Savings allocations and debt goals | implemented |
| Daily expense-entry reminders | implemented | Android opt-in 8:30 PM local default, one stable daily notification, permission/scheduling status and recovery, notification tap opens empty expense Fast Entry; device-local preference excluded from backup/restore; iOS out of scope |

#### Phase 2 deferred expense-reminder capabilities

The daily expense-entry reminder MVP excludes the following from Phase 2 implementation scope:

- Multiple reminders or schedules.
- Weekday or selected-date configuration.
- Snooze controls.
- Smart, activity-based, or contextual reminders.
- Push notifications or server-side scheduling.
- Cloud synchronization of reminder preferences.
- Reminder-created or reminder-prefilled transactions.
- Preselected categories or accounts.
- Notification history or analytics.
- Scheduling on unsupported web builds.

These reminder preferences are device-local and stored separately from financial
data. They are excluded from SQLite backup/restore, so restoring a financial
snapshot does not enable or reschedule a reminder. The MVP keeps the effective
state off until notification permission and scheduling both succeed. It reports
permission-required or denied states with Settings recovery actions, unsupported
build/platform states without a misleading on state, and scheduling failures with
retry guidance. App restart or permission revocation reconciles stale schedules
and leaves no silent or duplicate reminder enabled.

### Phase 3

Authentication, encrypted remote backup, cloud synchronization, conflict UX, multi-device
deployment, shared workspaces, and scale testing are **planned**. They are not exposed as working
controls and shared workspaces remain a separate product decision.

## Implemented feature summary

- Exact-money, immutable, double-entry ledger primitives for income, expense,
  transfer, fee, card purchase/repayment, linked partial/full purchase refunds,
  opening balance, reversal, and correction operations. Refunds reduce expenses,
  never income; corrections currently support single-split transactions.
- Ledger-derived account balances and account activity, with SQLite
  repositories and numbered migrations; durable reconciliation sessions and
  workflow.
- Account, category, and payment-mode lifecycle screens and SQLite-backed data
  flows. Existing account type, classification, currency, and credit-card relationship
  are immutable; the account editor presents fixed values as read-only information.
- Account transfers, fees, and FX persistence and mobile entry support.
- Transaction entry, search, sorting, date/type/account/category/payment filters,
  transaction detail, dashboard summaries, and ledger-derived reports.
- Transaction receipt attachments, including staged Fast Entry selection, app-private storage,
  transaction-detail management, and media-aware backup/restore.
- A durable, idempotent SQLite sync operation queue with a disabled network
  adapter. Cloud synchronization is not active.
- CSV parsing/export, retry-safe import batches, the guided local import
  workflow, durable row audit, backup snapshot validation, and local Settings
  backup export and restore with destructive confirmation.
- XLSX and PDF report exports, including exact minor-unit and display text,
  report/filter metadata, fixed layouts, empty-report states, typed limit and
  sharing failures, and Android/iOS temporary-file sharing.
- Savings allocations and debt goals, including exact shared-account coverage,
  ledger-derived shortfalls, liability baselines and progress, and an accessible
  mobile Goals workflow. Goal CRUD does not create or mutate journals.
- Budget workflows, including migration 12, exact durable budget records, overall and
  expense-category scope, calendar periods, rollover, warning thresholds, refund attribution,
  ledger-derived progress, offline CRUD/archive, backup/restore, and an accessible mobile screen.

Package or screen implementations do not mark a broader MVP plan complete unless
its plan document and archive status say so.

## Plan status

| Phase | Plan | Status | Prerequisites | Plan link |
| --- | --- | --- | --- | --- |
| Foundation | Account management | Completed | None | [plan](copilot_plans/completed/account-management/plan.md) |
| Foundation | Category management | Completed | None | [plan](copilot_plans/completed/category-management/plan.md) |
| Foundation | Payment-mode management | Completed | None | [plan](copilot_plans/completed/payment-mode-management/plan.md) |
| Foundation | Bottom navigation density | Completed | [Planning and overview layout](copilot_plans/completed/planning-layout-overview-reports/plan.md) | [plan](copilot_plans/completed/bottom-navigation-density/plan.md) |
| Foundation | Durable local sync queue | Completed | None; retain the no-network adapter | [plan](copilot_plans/completed/durable-local-sync-queue/plan.md) |
| Foundation | Mobile E2E coverage | Planned | Tooling decision; journeys follow implemented workflows | [plan](copilot_plans/new/mobile-e2e-coverage/plan.md) |
| Foundation | Performance and scalability | Planned | Approved measurable workload targets | [plan](copilot_plans/new/performance-scalability/plan.md) |
| Core workflow | Split transactions | Completed | [Category management](copilot_plans/completed/category-management/plan.md) | [plan](copilot_plans/completed/split-transactions/plan.md) |
| Core workflow | Transfers, fees, and FX | Completed | [Account management](copilot_plans/completed/account-management/plan.md) | [plan](copilot_plans/completed/transfers-fees-fx/plan.md) |
| Core workflow | Basic card purchases and repayments | Completed | [Account management](copilot_plans/completed/account-management/plan.md) | [plan](copilot_plans/completed/basic-card-purchase-repayment/plan.md) |
| Core workflow | Guided CSV import | Completed | [Account management](copilot_plans/completed/account-management/plan.md), [Category management](copilot_plans/completed/category-management/plan.md); import commit contract | [plan](copilot_plans/completed/guided-csv-import/plan.md) |
| Core workflow | Local backup and restore | Completed | None; extend coverage for each new durable entity | [plan](copilot_plans/completed/backup-restore-workflow/plan.md) |
| Core workflow | Repeat past transactions | Planned | Existing income/expense detail and Fast Entry; no schema change | [plan](copilot_plans/completed/repeat-transactions/plan.md) |
| Core workflow | Saved CSV import profiles | Completed | [Guided CSV import](copilot_plans/completed/guided-csv-import/plan.md); extend local backup coverage | [plan](copilot_plans/completed/csv-import-profiles/plan.md) |
| Core workflow | Transaction receipt attachments | Completed | Camera/photo/PDF receipts can be staged in Fast Entry and attached after save, or added later in transaction detail; media-aware backup/restore | [plan](copilot_plans/completed/transaction-receipts/plan.md) |
| Ledger workflow | Refunds and corrections | Completed | Transaction history; [Split transactions](copilot_plans/completed/split-transactions/plan.md) for split refunds | [plan](copilot_plans/completed/refunds-corrections/plan.md) |
| Ledger workflow | Reconciliation | Completed | [Account management](copilot_plans/completed/account-management/plan.md); ledger-derived account activity | [plan](copilot_plans/completed/reconciliation/plan.md) |
| Ledger workflow | Recurring transactions | Completed | Approved recurrence behavior | [plan](copilot_plans/completed/recurring-transactions/plan.md) |
| Ledger workflow | Budget workflows | Completed | [Category management](copilot_plans/completed/category-management/plan.md), [Split transactions](copilot_plans/completed/split-transactions/plan.md), and [Refunds and corrections](copilot_plans/completed/refunds-corrections/plan.md) semantics | [plan](copilot_plans/completed/budget-workflows/plan.md) |
| Ledger workflow | Daily expense-entry reminders | Completed | Android notification permission/scheduling, Settings UX, Fast Entry navigation, and deterministic tests; iOS remains out of scope | [plan](copilot_plans/completed/expense-entry-reminders/plan.md) |
| Ledger workflow | Credit-card statements and reminders | Completed | [Basic card purchases and repayments](copilot_plans/completed/basic-card-purchase-repayment/plan.md); immutable statement snapshots and explicit reminder-status states | [plan](copilot_plans/completed/credit-card-statements-reminders/plan.md) |
| Ledger workflow | Savings allocations and debt goals | Completed | [Account management](copilot_plans/completed/account-management/plan.md), [basic card purchases and repayments](copilot_plans/completed/basic-card-purchase-repayment/plan.md); extend backup coverage | [plan](copilot_plans/completed/savings-debt-goals/plan.md) |
| Reports and export | Advanced reports and dashboard | Completed | Relevant ledger workflow plans; reporting service contracts | [plan](copilot_plans/completed/advanced-reports-dashboard/plan.md) |
| Reports and export | XLSX/PDF export | Completed | Stable report contract and approved offline-compatible format decision | [plan](copilot_plans/completed/xlsx-pdf-export/plan.md) |
| Reports and export | Bank-specific import adapters | Planned | [Guided CSV import](copilot_plans/completed/guided-csv-import/plan.md); approved format list | [plan](copilot_plans/new/bank-import-adapters/plan.md) |
| Cloud and devices | On-device privacy controls | Planned | Platform authentication and lifecycle decision; independent of cloud authentication | [plan](copilot_plans/new/local-privacy-controls/plan.md) |
| Cloud and devices | Authentication | Planned | Approved identity provider and local-data ownership/recovery decision | [plan](copilot_plans/new/authentication/plan.md) |
| Cloud and devices | Cloud synchronization | Planned | [Durable local sync queue](copilot_plans/completed/durable-local-sync-queue/plan.md); provider/protocol decision and conflict contract | [plan](copilot_plans/new/cloud-synchronization/plan.md) |
| Cloud and devices | Conflict-resolution UX | Planned | [Cloud synchronization](copilot_plans/new/cloud-synchronization/plan.md); adapter responses | [plan](copilot_plans/new/conflict-resolution-ux/plan.md) |
| Cloud and devices | Multi-device deployment | Planned | [Authentication](copilot_plans/new/authentication/plan.md), [Cloud synchronization](copilot_plans/new/cloud-synchronization/plan.md), and [Conflict-resolution UX](copilot_plans/new/conflict-resolution-ux/plan.md) | [plan](copilot_plans/new/multi-device-deployment/plan.md) |
| Cloud and devices | Encrypted remote backup | Planned | [Local backup and restore](copilot_plans/completed/backup-restore-workflow/plan.md); threat model/key recovery and provider decisions | [plan](copilot_plans/new/encrypted-remote-backup/plan.md) |
| Cloud and devices | Shared-workspaces decision | Planned | Product/security decision only | [plan](copilot_plans/new/shared-workspaces-decision/plan.md) |

## Recommended implementation order

### 1. Foundations

Start the remaining independent work in parallel:

1. Mobile E2E tooling and journey contract.
2. Performance targets and workload decision.
3. Keep local backup snapshots complete as durable entities are added; guided
   CSV import and local backup/restore are complete.

### 2. Core transaction workflows

- Split transactions and basic card accounting are implemented.
- Guided CSV import depends on account/category mapping and an approved import
  commit contract.
- Local backup/restore is implemented; extend snapshot coverage whenever new
  durable entities are added.

### 3. Ledger-dependent workflows

- Refunds and corrections are implemented: linked refunds can target original
  splits; corrections currently support single-split transactions.
- Reconciliation is implemented on accounts and ledger-derived account activity.
- Recurring transactions depend on approved transaction types and missed-date
  policy.
- Budget workflows depend on categories, splits, and refund semantics.
- Card statements depend on immutable card accounting; reminder scheduling
  remains platform-disabled while permission and scheduling status is exposed.

### 4. Reports, exports, and import extensions

- Advanced reports depend on the data workflows they present and reporting
  service contracts.
- XLSX/PDF export is implemented over the stable report contract with
  offline-compatible format adapters.
- Bank-specific imports depend on guided CSV import and an approved format list.

### 5. Additional local enhancements

- Repeat past income/expense transactions and on-device privacy controls can be
  implemented independently of new durable entities.
- Saved import profiles and receipt attachments each extend durable storage and
  backup/restore. Serialize their database migration and backup-contract work
  rather than implementing those plans in parallel.
- Serialize new database migrations and backup-contract changes to avoid
  competing edits to shared schema and recovery surfaces. These enhancements do
  not require cloud sync or authentication.

### 6. Optional cloud and multi-device features

Do not begin live cloud implementation until the required product, provider,
privacy, and security decisions are approved:

1. Authentication: identity provider and local-data ownership/recovery.
2. Cloud synchronization: provider/protocol and conflict contract.
3. Conflict-resolution UX: adapter responses and immutable-ledger corrections.
4. Multi-device deployment: authentication, cloud sync, and conflicts.
5. Encrypted remote backup: threat model, key recovery, provider, and validated
   local backup/restore.
6. Shared-workspaces: decision-only unless a separate implementation plan is
   approved.

## Dependency summary

| Plan | Prerequisite |
| --- | --- |
| Account management | None |
| Category management | None |
| Payment-mode management | None |
| Durable local sync queue | None; keep the no-network adapter |
| Split transactions | Category management |
| Transfers, fees, and FX | Account management |
| Basic card purchases and repayments | Account management |
| Guided CSV import | Account/category mapping and import commit contract |
| Local backup and restore | Completed; extend coverage for each new durable entity |
| Refunds and corrections | Completed; transaction history and splits for split refunds |
| Reconciliation | Accounts and ledger-derived account activity |
| Recurring transactions | Approved recurrence behavior |
| Budget workflows | Categories, split and refund semantics |
| Credit-card statements and reminders | Card accounting and approved policy |
| Advanced reports and dashboard | Relevant ledger workflows and report contracts |
| XLSX/PDF export | Stable report contract and format decision |
| Bank-specific import adapters | Guided CSV import and approved formats |
| Repeat past transactions | Existing transaction detail and Fast Entry; no new plan prerequisite |
| Saved CSV import profiles | Guided CSV import; extend backup/restore for the new durable profile |
| Transaction receipt attachments | Fast Entry and transaction detail; extend backup/restore to include validated media files |
| On-device privacy controls | Approved platform authentication/lifecycle behavior; no cloud authentication dependency |
| Savings allocations and debt goals | Accounts and ledger-derived balances; extend backup/restore; budget workflows are not a prerequisite |
| Authentication | Approved identity and local-data ownership decision |
| Cloud synchronization | Durable queue, provider/protocol decision, conflict contract |
| Conflict-resolution UX | Sync contract and adapter responses |
| Multi-device deployment | Authentication, cloud sync, and conflict behavior |
| Encrypted remote backup | Threat model/key decision, provider, local backup/restore |
| Shared-workspaces decision | Product/security decision only |
| Performance and scalability | Approved measurable workload targets |
| Mobile E2E coverage | Tooling decision; journeys follow implemented workflows |

## Live-update instructions

At the end of every MVP plan implementation:

1. Update the plan and task statuses.
2. Move a fully completed plan directory from `docs/copilot_plans/new/` to
   `docs/copilot_plans/completed/`.
3. Update this document's status count, plan status, links, and implemented
   feature summary.
4. Run the relevant verification and accounting tests before marking the plan
   complete.
5. Do not mark a plan complete until its final archive task and verification
   criteria pass.

Keep this document active until every plan is completed or an explicit decision
archives it separately. Planned or in-progress work must remain visible in the
status table.
