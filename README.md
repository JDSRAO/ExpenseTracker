# Finora

**Personal Finance OS**

**Tagline:** “Your financial life, in focus.”

Offline-first personal expense and budget tracking for Android and iOS. The app is an Expo/React
Native TypeScript workspace backed by local SQLite and an immutable double-entry ledger.

## Status

The repository delivers a production-quality Phase 1 foundation described in `docs/roadmap.md`.
Income/expense entry, card purchases and repayments, local workspaces, account balances, the
planning-focused Budgets available-to-spend view, reports, transaction history, CSV/XLSX/PDF export, exact double-entry
accounting, backups, and a no-network sync boundary are executable.
The plan's advanced workflows are retained as tested packages or contracts where a complete,
reviewable mobile workflow is not yet connected; the roadmap identifies each status rather than
presenting a placeholder control as complete.

## Requirements

- Node.js 22+
- pnpm 10+
- Expo Go or an Android/iOS development environment

## Commands

```text
pnpm install
pnpm typecheck
pnpm lint
pnpm test
pnpm test:accounting
pnpm dev
pnpm android
pnpm ios
pnpm web
pnpm build
pnpm build:apk
```

`pnpm dev` starts Expo Go with an ngrok tunnel. Scan the newly generated QR code each time.
The app's workspace package dependencies are rebuilt before each app launch. If Metro reports stale
bundle/cache errors, run `pnpm run build:mobile-dependencies` and then
`pnpm --filter @expense/mobile start:clear`.
For a faster local-network connection, use `pnpm --filter @expense/mobile start:lan`.

## Packages

```text
apps/mobile             Expo application and workflow composition
packages/domain         Durable types, money, currencies, and domain errors
packages/validation      Input and schema validation
packages/ledger         Posting builders, journal invariants, balances, accounting policy
packages/database       SQLite schema, migrations, repositories, atomic persistence
packages/reporting      Ledger-derived report queries and typed parameters
packages/import-export  CSV workflow, export, backup, and restore validation
packages/sync-contracts  Provider-neutral operation/snapshot sync boundary
packages/ui             Accessible theme primitives
docs                     Accounting, architecture, migrations, import, and roadmap
tests                   Cross-package integration fixtures
```

Dependency direction is inward: the UI may use all packages; persistence and reporting depend on
domain/ledger; domain and validation do not depend on React Native or storage.

## Offline model

Transactions, reports, imports, exports, balances, and backups use only the local database. No
remote URL or sync control is present in the MVP. `DisabledSyncAdapter` demonstrates a testable sync
boundary without claiming network behavior.

## Financial limitations

- The app stores exact integer minor units and a rational exchange rate; no JavaScript
  floating-point money is permitted.
- User edits to posted transactions are represented by reversal and replacement journals.
- Fast Entry uses one concise, scrollable entry form with an explicit final review stage while
  preserving exact-money validation, advanced entry variants, repeat drafts, receipts, and safe retry
  behavior.
- Refunds reduce expense in the original transaction period by default; report filters can request
  refund-date attribution.
- Backups are unencrypted versioned ZIP packages and include database records plus receipt bytes.
  They are explicitly labeled as such; encrypt storage externally.
- Database startup validates migrations and core tables before data screens load. Supported
  partial migrations repair additively; transient failures can be retried without recreation or
  data reset, while future schemas show a non-destructive recovery state.
- Receipt files remain app-private and can include sensitive information. Camera, photo, and PDF
  permissions are requested only when the user chooses an attachment action. Receipts can be
  staged while creating a transaction or added later from transaction detail.
- The MVP uses one device and does not provide authentication, cloud backup, or multi-device conflict
  resolution.
- Daily expense reminders are an opt-in Android local preference: the Settings toggle starts
  off, permission and scheduling must both succeed to enable it, and tapping it opens empty expense
  Fast Entry. Reminder preferences and OS schedules are device-local and are excluded from backup
  and restore; denied permission, unsupported platforms, and scheduling failures keep the effective
  state off with recovery guidance. Deferments are listed in `docs/roadmap.md`.

See `docs/architecture.md`, `docs/accounting-rules.md`, `docs/roadmap.md`,
`docs/reconciliation-guide.md`, and `docs/credit-card-statements-guide.md`.
