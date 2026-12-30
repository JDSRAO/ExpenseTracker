# 006 - Complete verification

**Status:** pending

**Plan:** [Savings Goal Funding](../plan.md)

**Prerequisites:**

- [001 - Define funding contracts](001-funding-contracts.md)
- [002 - Add funding schema and persistence](002-funding-schema-and-persistence.md)
- [003 - Implement compound funding command](003-compound-funding-command.md)
- [004 - Build goal funding UI and history](004-goal-funding-ui.md)
- [005 - Update backup, reports, and documentation](005-funding-backup-docs.md)

## Goal

Verify end-to-end accounting, persistence, UI, accessibility, and recovery behavior.

## Scope

Add or complete only focused coverage required by this feature. Exercise:

- existing-funds allocation;
- income funding;
- same-currency transfer funding;
- target and shared-account limits;
- outflow shortfall;
- archive/release;
- journal and allocation rollback;
- retry and conflicting payload;
- migration 14 to 15;
- backup/restore;
- unavailable and archived accounts;
- correction/reversal fixtures;
- dynamic text and screen-reader labels.
- goal target-progress bars;
- shared-account allocation capacity;
- funding-history source separation;
- shortfall, no-data, insufficient-history, and target-reached visuals;
- debt starting/current/target values and trend fallback.

## Verification

Run exact repository commands:

```powershell
pnpm test:accounting
pnpm --filter @expense/database test
pnpm --filter @expense/ledger test
pnpm --filter @expense/domain test
pnpm --filter @expense/mobile test -- src/screens/GoalsScreen.test.tsx
pnpm typecheck
pnpm lint
```

## Completion criteria

- All commands pass.
- No test or implementation computes money with JavaScript floating-point values.
- Every compound success or failure is atomic and idempotent.
- UI copy distinguishes ledger money movement from planning earmarks.
- Required docs are updated and linked.

