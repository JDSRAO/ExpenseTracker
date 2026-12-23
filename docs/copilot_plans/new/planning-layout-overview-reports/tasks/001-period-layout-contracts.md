# 001 - Define period-aware Overview and shared layout contracts

**Status:** pending

## Plan and prerequisites

- [Back to plan](../plan.md)
- Prerequisites: None

## Goal

Define the smallest period-aware read contract for Overview and shared UI contracts for period
selection and the FAB without moving finance calculations into React Native.

## Verified files to inspect

- [DashboardView](../../../../../apps/mobile/src/data/types.ts)
- [sqliteRepository](../../../../../apps/mobile/src/data/sqliteRepository.ts)
- [DashboardScreen](../../../../../apps/mobile/src/screens/DashboardScreen.tsx)
- [reporting package](../../../../../packages/reporting/src/index.ts)
- [mobile UI components](../../../../../packages/ui/src/components.tsx)

## Scope

- Define a typed mobile period value for current month, last month, and custom range.
- Extend the dashboard repository method contract only as needed to accept an optional typed range.
- Continue deriving all money and budget values in ledger/reporting services.
- Define reusable shared props for period controls and FAB behavior if the UI package owns them.
- Add deterministic date boundary helpers for current-month and last-month defaults.

## Invariants

- Use local calendar dates as `YYYY-MM-DD`; do not convert them to UTC for reporting.
- Use integer minor units and existing formatted labels only; React Native performs no arithmetic.
- Existing no-argument dashboard calls remain valid if the repository method gains an optional range.
- Invalid custom ranges are rejected before repository/report loading.

## Tests

Before implementation, add focused date-period tests in the existing mobile test suite:

```bash
pnpm --filter @expense/mobile test
```

Required cases:

- Current month boundaries.
- Last month boundaries across month and year changes.
- Custom range acceptance and start-after-end rejection.
- Optional repository range behavior remains backward-compatible.

## Completion criteria

- The period contract is typed and used by Overview and repository adapter code.
- No UI package or mobile screen performs money, budget, card, or accounting calculations.
- Existing dashboard result fields remain available.
- Focused tests pass.

## Verification

```bash
pnpm --filter @expense/mobile test
pnpm typecheck
pnpm lint
```
