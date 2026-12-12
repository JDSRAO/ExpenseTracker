# MVP implementation order and dependencies

This document recommends an implementation sequence for the plans under
`docs/copilot_plans/new/`. It orders work by prerequisite and shared foundation,
not by plan status. Independent plans may proceed in parallel when they do not
compete for the same files or decisions.

## Recommended order

### 1. Foundations

Start these in parallel:

1. [Account management](../copilot_plans/new/account-management/plan.md) — establishes account creation, classification, and selection.
2. [Category management](../copilot_plans/new/category-management/plan.md) — establishes compatible income/expense categories.
3. [Payment-mode management](../copilot_plans/new/payment-mode-management/plan.md) — manages descriptive payment modes independently of accounts.
4. [Durable local sync queue](../copilot_plans/new/durable-local-sync-queue/plan.md) — prepares persistence for future synchronization; keep the adapter disabled and make no network calls.
5. [Mobile E2E coverage](../copilot_plans/new/mobile-e2e-coverage/plan.md): tooling and journey contract — choose the test approach and define journeys early; device journeys follow as features become available.
6. [Performance and scalability](../copilot_plans/new/performance-scalability/plan.md): workload and target decision — agree on measurable targets before optimization.

### 2. Core transaction workflows

After the relevant foundations:

- [Split transactions](../copilot_plans/new/split-transactions/plan.md) depend on [category management](../copilot_plans/new/category-management/plan.md) and the existing expense/income entry path.
- [Transfers, fees, and FX](../copilot_plans/new/transfers-fees-fx/plan.md) depend on [account management](../copilot_plans/new/account-management/plan.md).
- [Basic card purchases and repayments](../copilot_plans/new/basic-card-purchase-repayment/plan.md) depend on [account management](../copilot_plans/new/account-management/plan.md).
- [Guided CSV import](../copilot_plans/new/guided-csv-import/plan.md) depends on account/category mapping and its import commit contract.
- [Local backup and restore workflow](../copilot_plans/new/backup-restore-workflow/plan.md) can proceed alongside these, but must include every durable entity as new schemas are added.

### 3. Ledger-dependent workflows

- [Refunds and corrections](../copilot_plans/new/refunds-corrections/plan.md) depend on transaction history; split-specific refunds also depend on [split transactions](../copilot_plans/new/split-transactions/plan.md).
- [Reconciliation](../copilot_plans/new/reconciliation/plan.md) depends on [account management](../copilot_plans/new/account-management/plan.md) and ledger-derived account activity.
- [Recurring transactions](../copilot_plans/new/recurring-transactions/plan.md) can proceed after its supported transaction types, missed-date behavior, and calendar policies are approved.
- [Budget workflows](../copilot_plans/new/budget-workflows/plan.md) depend on [category management](../copilot_plans/new/category-management/plan.md) and settled split/refund semantics.
- [Credit-card statements and reminders](../copilot_plans/new/credit-card-statements-reminders/plan.md) depend on [basic card purchase/repayment accounting](../copilot_plans/new/basic-card-purchase-repayment/plan.md) and an approved statement/reminder policy.

### 4. Reports, exports, and import extensions

- [Advanced reports and dashboard](../copilot_plans/new/advanced-reports-dashboard/plan.md) should follow the data workflows they present, especially [refunds](../copilot_plans/new/refunds-corrections/plan.md), [budgets](../copilot_plans/new/budget-workflows/plan.md), and [card statements](../copilot_plans/new/credit-card-statements-reminders/plan.md). Keep calculations in reporting services.
- [XLSX/PDF export](../copilot_plans/new/xlsx-pdf-export/plan.md) depends on a stable report contract and an approved offline-compatible library/format decision.
- [Bank-specific import adapters](../copilot_plans/new/bank-import-adapters/plan.md) depend on [guided CSV import](../copilot_plans/new/guided-csv-import/plan.md) and explicit approval of the initial bank formats.

### 5. Optional cloud and multi-device features

Do not begin live cloud implementation until the required product, provider, privacy, and security decisions are approved.

1. [Authentication](../copilot_plans/new/authentication/plan.md) starts with approval of the identity provider and local-data ownership/recovery behavior.
2. [Cloud synchronization](../copilot_plans/new/cloud-synchronization/plan.md) starts with an approved server/protocol/provider decision. It depends on the [durable local queue](../copilot_plans/new/durable-local-sync-queue/plan.md) and a defined conflict contract.
3. [Conflict-resolution UX](../copilot_plans/new/conflict-resolution-ux/plan.md) depends on the sync conflict contract and working adapter responses. Its UI follows the provider integration; posted ledger data must be corrected, never overwritten.
4. [Multi-device deployment](../copilot_plans/new/multi-device-deployment/plan.md) depends on [authentication](../copilot_plans/new/authentication/plan.md), [cloud sync](../copilot_plans/new/cloud-synchronization/plan.md), and conflict-resolution behavior.
5. [Encrypted remote backup](../copilot_plans/new/encrypted-remote-backup/plan.md) depends on a threat model/key-recovery decision, an approved remote provider, and validated [local backup/restore](../copilot_plans/new/backup-restore-workflow/plan.md) behavior. It is separate from transaction synchronization.
6. [Shared-workspaces decision](../copilot_plans/new/shared-workspaces-decision/plan.md) is decision-only. Any implementation requires a separate approved plan.

### 6. Cross-cutting follow-through

- Add [mobile E2E journeys](../copilot_plans/new/mobile-e2e-coverage/plan.md) as each workflow becomes executable; do not make screenshots the sole acceptance evidence.
- After [performance targets](../copilot_plans/new/performance-scalability/plan.md) are approved, measure representative workloads and optimize only verified bottlenecks.
- Update migrations, backup coverage, accounting/report documentation, and deterministic tests with the feature that introduces each durable entity or rule.

## Dependency summary

| Plan | Prerequisite |
| --- | --- |
| Plan | Prerequisite |
| --- | --- |
| [Account management](../copilot_plans/new/account-management/plan.md) | None |
| [Category management](../copilot_plans/new/category-management/plan.md) | None |
| [Payment-mode management](../copilot_plans/new/payment-mode-management/plan.md) | None |
| [Durable local sync queue](../copilot_plans/new/durable-local-sync-queue/plan.md) | None; retain the no-network adapter |
| [Split transactions](../copilot_plans/new/split-transactions/plan.md) | [Category management](../copilot_plans/new/category-management/plan.md) |
| [Transfers, fees, and FX](../copilot_plans/new/transfers-fees-fx/plan.md) | [Account management](../copilot_plans/new/account-management/plan.md) |
| [Basic card purchases and repayments](../copilot_plans/new/basic-card-purchase-repayment/plan.md) | [Account management](../copilot_plans/new/account-management/plan.md) |
| [Guided CSV import](../copilot_plans/new/guided-csv-import/plan.md) | Account and category mapping |
| [Local backup and restore](../copilot_plans/new/backup-restore-workflow/plan.md) | Coordinate coverage with all durable-schema changes |
| [Credit-card statements and reminders](../copilot_plans/new/credit-card-statements-reminders/plan.md) | [Basic card accounting](../copilot_plans/new/basic-card-purchase-repayment/plan.md); approved statement/reminder policy |
| [Reconciliation](../copilot_plans/new/reconciliation/plan.md) | [Account management](../copilot_plans/new/account-management/plan.md) and account activity |
| [Recurring transactions](../copilot_plans/new/recurring-transactions/plan.md) | Approved recurrence behavior |
| [Refunds and corrections](../copilot_plans/new/refunds-corrections/plan.md) | Transaction history; [split transactions](../copilot_plans/new/split-transactions/plan.md) for split-specific refunds |
| [Budget workflows](../copilot_plans/new/budget-workflows/plan.md) | Category, split, and refund semantics |
| [Advanced reports and dashboard](../copilot_plans/new/advanced-reports-dashboard/plan.md) | Relevant data workflows and report contracts |
| [XLSX/PDF export](../copilot_plans/new/xlsx-pdf-export/plan.md) | Stable reporting contract and library/format decision |
| [Bank-specific import adapters](../copilot_plans/new/bank-import-adapters/plan.md) | [Guided CSV import](../copilot_plans/new/guided-csv-import/plan.md) and approved format list |
| [Authentication](../copilot_plans/new/authentication/plan.md) | Approved identity and local-data ownership decision |
| [Cloud synchronization](../copilot_plans/new/cloud-synchronization/plan.md) | [Durable local queue](../copilot_plans/new/durable-local-sync-queue/plan.md), approved provider/protocol, defined conflict contract |
| [Conflict-resolution UX](../copilot_plans/new/conflict-resolution-ux/plan.md) | Sync conflict contract and adapter responses |
| [Multi-device deployment](../copilot_plans/new/multi-device-deployment/plan.md) | Authentication, cloud sync, and conflict-resolution behavior |
| [Encrypted remote backup](../copilot_plans/new/encrypted-remote-backup/plan.md) | Threat model/key decision, remote provider, validated local backup/restore |
| [Shared-workspaces decision](../copilot_plans/new/shared-workspaces-decision/plan.md) | Product/security decision only; implementation needs a separate plan |
| [Performance and scalability](../copilot_plans/new/performance-scalability/plan.md) | Approved measurable workload targets before optimization |
| [Mobile E2E coverage](../copilot_plans/new/mobile-e2e-coverage/plan.md) | Tooling decision first; journeys follow implemented workflows |

## Decisions that must remain explicit

Resolve these with the relevant plan before implementation: authentication and sync providers;
encryption threat model, key ownership, and recovery; initial bank formats; recurring transaction
types and missed-date policy; statement/reminder rules; shared-workspace go/no-go; and performance
targets. Do not infer these choices from this ordering.
