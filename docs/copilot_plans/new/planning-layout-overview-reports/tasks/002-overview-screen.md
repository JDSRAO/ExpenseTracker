# 002 - Redesign the Overview screen

**Status:** pending

## Plan and prerequisites

- [Back to plan](../plan.md)
- Prerequisite: [001 - Define period-aware Overview and shared layout contracts](001-period-layout-contracts.md)

## Goal

Redesign [DashboardScreen](../../../../../apps/mobile/src/screens/DashboardScreen.tsx) as a
planning-first Overview for the active workspace and selected period.

## Scope

- Rename visible Dashboard copy to Overview.
- Default to the current local calendar month.
- Provide current month, last month, and custom-range controls.
- Lead with available to spend.
- Present income and spending as clear secondary values.
- Preserve monthly movement, budget health, card outstanding, net worth or balance context, and
  recent transactions.
- Preserve workspace switching, refresh, loading, empty, error, retry, and offline behavior.
- Remove the current full-width add-transaction and goals buttons from the Overview action area.

## UX requirements

- The period and active workspace remain visible at the top.
- Available to spend is not rendered as equal emphasis to total wealth.
- Values must remain readable with dynamic text and on 320 px-wide layouts.
- State changes do not imply that a zero value is populated data when the read model is empty.
- Keep bottom padding sufficient for the FAB and tab bar.
- Preserve existing transaction-row navigation to Transaction Detail.

## Tests

Add focused rendering tests using the existing mobile Vitest setup:

```bash
pnpm --filter @expense/mobile test
```

Required cases:

- Default current-month heading and period.
- Last-month selection.
- Custom-range selection and invalid-range rejection.
- Available-to-spend, income, spending, monthly movement, budget, card, and recent-transaction content.
- Loading, empty, error, and retry rendering.

## Completion criteria

- Overview uses package-derived data and existing labels.
- No exact-money arithmetic or report derivation occurs in React Native.
- The six-tab navigation remains unchanged.
- Overview passes focused mobile tests.

## Verification

```bash
pnpm --filter @expense/mobile test
pnpm typecheck
pnpm lint
```
