# MVP roadmap and implementation matrix

Status legend: **implemented** = executable and covered by validation; **stubbed** = contract or
non-functional shell is present; **planned** = specified only and not represented as a working UI
control.

## Phase 1

| Surface | Status | Delivery note |
| --- | --- | --- |
| Monorepo, Expo shell, bottom navigation | implemented | pnpm + Turborepo + strict TS |
| Workspaces | implemented | local repositories, switching, and default Personal workspace |
| Accounts, categories, payment modes | stubbed | payment-mode management is implemented locally; account/category editing UI is planned |
| Income, expense, transaction history | implemented | atomic double-entry mobile workflow |
| Splits | stubbed | executable ledger contract; multi-category mobile workflow is planned |
| Transfers, fees, cross-currency preservation | stubbed | executable atomic ledger batch; guided mobile workflow is planned |
| Refunds and corrections | stubbed | immutable ledger reversal contract; refund selection UI is planned |
| Card purchase/repayment | stubbed | linked liability ledger; card entry workflow and statements planned |
| Account balances, dashboard, core reports | implemented | ledger-derived |
| CSV import/export | stubbed | validated import engine and working mobile CSV export; guided native import UX is planned |
| Backup and restore | stubbed | checksummed, unencrypted repository snapshot; staged restore UI is planned |
| Themes/accessibility | implemented | mobile design system and semantic labels |
| Future sync boundary | stubbed | disabled no-network adapter and protocol |
| Crash/retry/restore integrations | implemented | deterministic database tests; device end-to-end tests are planned |

## Phase 2

| Surface | Status |
| --- | --- |
| Full card statements, interest/fees UI, reminders | planned |
| Reconciliation workflow | planned |
| Recurring rule generation and missed-date UX | planned |
| Budget rollout and management workflow | stubbed; contract and calculations only |
| Advanced reports and richer dashboard | planned |
| XLSX/PDF export | planned |
| Bank-specific import adapters | planned |

## Phase 3

Authentication, encrypted remote backup, cloud synchronization, conflict UX, multi-device
deployment, shared workspaces, and scale testing are **planned**. They are not exposed as working
controls and shared workspaces remain a separate product decision.
