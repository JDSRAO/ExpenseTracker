# MVP roadmap and implementation status

**Live status:** 7 completed / 18 planned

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
| Accounts, categories, payment modes | implemented | account, category, and payment-mode lifecycle flows are implemented locally |
| Income, expense, transaction history | implemented | atomic double-entry mobile workflow |
| Splits | implemented | executable ledger contract and mobile split workflow |
| Transfers, fees, cross-currency preservation | implemented | atomic ledger batch and guided mobile workflow |
| Refunds and corrections | stubbed | immutable ledger reversal contract; refund selection UI remains planned |
| Card purchase/repayment | implemented | linked liability ledger, mobile purchase/repayment entry, history, outstanding, and available credit |
| Account balances, dashboard, core reports | implemented | ledger-derived |
| CSV import/export | stubbed | validated import engine and working mobile CSV export; guided native import UX remains planned |
| Backup and restore | stubbed | checksummed, unencrypted repository snapshot; staged restore UI remains planned |
| Themes/accessibility | implemented | mobile design system and semantic labels |
| Future sync boundary | implemented | durable local queue and disabled no-network adapter |
| Crash/retry/restore integrations | stubbed | deterministic database tests; device end-to-end tests remain planned |

### Phase 2

| Surface | Status |
| --- | --- |
| Full card statements, interest/fees UI, reminders | planned |
| Reconciliation workflow | planned |
| Recurring rule generation and missed-date UX | planned |
| Budget rollout and management workflow | stubbed; contract and calculations only |
| Advanced reports and richer dashboard | planned |
| XLSX/PDF export | planned |
| Bank-specific import adapters | planned |

### Phase 3

Authentication, encrypted remote backup, cloud synchronization, conflict UX, multi-device
deployment, shared workspaces, and scale testing are **planned**. They are not exposed as working
controls and shared workspaces remain a separate product decision.

## Implemented feature summary

- Exact-money, immutable, double-entry ledger primitives for income, expense,
  transfer, fee, card purchase/repayment, refund, opening balance, reversal,
  and correction operations.
- Ledger-derived account balances and account activity, with SQLite
  repositories and numbered migrations.
- Account, category, and payment-mode lifecycle screens and SQLite-backed data
  flows.
- Account transfers, fees, and FX persistence and mobile entry support.
- Transaction entry, search, sorting, date/type/account/category/payment filters,
  transaction detail, dashboard summaries, and ledger-derived reports.
- A durable, idempotent SQLite sync operation queue with a disabled network
  adapter. Cloud synchronization is not active.
- CSV parsing/export, retry-safe import batch primitives, and backup snapshot
  validation primitives. Guided mobile import and restore workflows remain
  planned.

Package or screen implementations do not mark a broader MVP plan complete unless
its plan document and archive status say so.

## Plan status

| Phase | Plan | Status | Plan link |
| --- | --- | --- | --- |
| Foundation | Account management | Completed | [plan](copilot_plans/completed/account-management/plan.md) |
| Foundation | Category management | Completed | [plan](copilot_plans/completed/category-management/plan.md) |
| Foundation | Payment-mode management | Completed | [plan](copilot_plans/completed/payment-mode-management/plan.md) |
| Foundation | Durable local sync queue | Completed | [plan](copilot_plans/completed/durable-local-sync-queue/plan.md) |
| Foundation | Mobile E2E coverage | Planned | [plan](copilot_plans/new/mobile-e2e-coverage/plan.md) |
| Foundation | Performance and scalability | Planned | [plan](copilot_plans/new/performance-scalability/plan.md) |
| Core workflow | Split transactions | Completed | [plan](copilot_plans/completed/split-transactions/plan.md) |
| Core workflow | Transfers, fees, and FX | Completed | [plan](copilot_plans/completed/transfers-fees-fx/plan.md) |
| Core workflow | Basic card purchases and repayments | Completed | [plan](copilot_plans/completed/basic-card-purchase-repayment/plan.md) |
| Core workflow | Guided CSV import | Planned | [plan](copilot_plans/new/guided-csv-import/plan.md) |
| Core workflow | Local backup and restore | Planned | [plan](copilot_plans/new/backup-restore-workflow/plan.md) |
| Ledger workflow | Refunds and corrections | Planned | [plan](copilot_plans/new/refunds-corrections/plan.md) |
| Ledger workflow | Reconciliation | Planned | [plan](copilot_plans/new/reconciliation/plan.md) |
| Ledger workflow | Recurring transactions | Planned | [plan](copilot_plans/new/recurring-transactions/plan.md) |
| Ledger workflow | Budget workflows | Planned | [plan](copilot_plans/new/budget-workflows/plan.md) |
| Ledger workflow | Credit-card statements and reminders | Planned | [plan](copilot_plans/new/credit-card-statements-reminders/plan.md) |
| Reports and export | Advanced reports and dashboard | Planned | [plan](copilot_plans/new/advanced-reports-dashboard/plan.md) |
| Reports and export | XLSX/PDF export | Planned | [plan](copilot_plans/new/xlsx-pdf-export/plan.md) |
| Reports and export | Bank-specific import adapters | Planned | [plan](copilot_plans/new/bank-import-adapters/plan.md) |
| Cloud and devices | Authentication | Planned | [plan](copilot_plans/new/authentication/plan.md) |
| Cloud and devices | Cloud synchronization | Planned | [plan](copilot_plans/new/cloud-synchronization/plan.md) |
| Cloud and devices | Conflict-resolution UX | Planned | [plan](copilot_plans/new/conflict-resolution-ux/plan.md) |
| Cloud and devices | Multi-device deployment | Planned | [plan](copilot_plans/new/multi-device-deployment/plan.md) |
| Cloud and devices | Encrypted remote backup | Planned | [plan](copilot_plans/new/encrypted-remote-backup/plan.md) |
| Cloud and devices | Shared-workspaces decision | Planned | [plan](copilot_plans/new/shared-workspaces-decision/plan.md) |

## Recommended implementation order

### 1. Foundations

Start the remaining independent work in parallel:

1. Mobile E2E tooling and journey contract.
2. Performance targets and workload decision.
3. Core workflows that unblock the ledger: guided CSV import and local backup/restore.

### 2. Core transaction workflows

- Split transactions and basic card accounting are implemented.
- Guided CSV import depends on account/category mapping and an approved import
  commit contract.
- Local backup/restore can proceed alongside these workflows, but must cover
  every durable entity as schemas are added.

### 3. Ledger-dependent workflows

- Refunds and corrections depend on transaction history; split refunds also
  depend on split transactions.
- Reconciliation depends on accounts and ledger-derived account activity.
- Recurring transactions depend on approved transaction types and missed-date
  policy.
- Budget workflows depend on categories, splits, and refund semantics.
- Card statements/reminders depend on card accounting and an approved
  statement/reminder policy.

### 4. Reports, exports, and import extensions

- Advanced reports depend on the data workflows they present and reporting
  service contracts.
- XLSX/PDF export depends on a stable report contract and an offline-compatible
  library/format decision.
- Bank-specific imports depend on guided CSV import and an approved format list.

### 5. Optional cloud and multi-device features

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
| Local backup and restore | Coverage for all durable entities |
| Refunds and corrections | Transaction history; splits for split refunds |
| Reconciliation | Accounts and ledger-derived account activity |
| Recurring transactions | Approved recurrence behavior |
| Budget workflows | Categories, split and refund semantics |
| Credit-card statements and reminders | Card accounting and approved policy |
| Advanced reports and dashboard | Relevant ledger workflows and report contracts |
| XLSX/PDF export | Stable report contract and format decision |
| Bank-specific import adapters | Guided CSV import and approved formats |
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
