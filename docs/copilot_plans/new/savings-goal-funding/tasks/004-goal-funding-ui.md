# 004 - Build goal funding UI and history

**Status:** pending

**Plan:** [Savings Goal Funding](../plan.md)

**Prerequisites:** [003 - Implement compound funding command](003-compound-funding-command.md)

## Goal

Extend the Goals workflow with accessible funding modes, confirmation, history, and recovery states.

## Scope

Inspect [Goals screen](../../../../../apps/mobile/src/screens/GoalsScreen.tsx), [mobile repository types](../../../../../apps/mobile/src/data/types.ts),
[SQLite mobile adapter](../../../../../apps/mobile/src/data/sqliteRepository.ts), and the existing
[Fast Entry transfer UI](../../../../../apps/mobile/src/screens/FastEntryScreen.tsx).

Rework goal creation so a new goal starts with a zero earmark. The allocation field becomes
`Amount earmarked now`.

Add `Add to goal` with:

- `Allocate existing funds`;
- `Add income`;
- `Transfer money`.

Show a review state containing source/destination, amount, ledger balances, target remaining
amount, shared allocations, available capacity, and resulting goal progress.

Add funding history with transaction links where applicable and derived states:

- `ON_TRACK`
- `BEHIND`
- `FUNDED`
- `SHORTFALL`
- `TARGET_REACHED`
- `ACCOUNT_ARCHIVED`

Add the MVP visualizations:

- A compact target-progress bar on each savings goal and debt goal card.
- A stacked shared-account allocation bar that identifies each goal, unallocated balance, and
  shortfall.
- Monthly funding-history bars that keep `income`, `transfer`, and `existing-funds earmark`
  funding separate.
- A debt ledger-balance trend after sufficient posted liability activity exists; show exact
  starting, current, and target values even when no trend is available.

Do not add a donut chart, automatic forecast, net-worth chart, or investment projection. Do not
present earmarks as actual account deposits or expose visual-only status meaning.

Every chart must have exact text, a matching accessible label/legend, dynamic-type-safe layout,
and a useful no-data or insufficient-history state.

## Test-first step

Add focused mobile tests in `apps/mobile/src/screens/GoalsScreen.test.tsx` for funding mode
selection, amount limits, confirmation copy, success, rollback, retry, unavailable account states,
target progress labels, shared-account stacked capacity, funding-history source separation,
shortfall state, and debt trend fallback.

Run before implementation:

```powershell
pnpm --filter @expense/mobile test -- src/screens/GoalsScreen.test.tsx
```

The tests must fail because funding actions and history do not exist.

## Verification

- `pnpm --filter @expense/mobile test -- src/screens/GoalsScreen.test.tsx`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- A user can allocate existing funds without seeing a money-movement claim.
- Funding through income or transfer visibly reviews both account and goal effects.
- Insufficient balance/capacity states show exact recovery.
- Saving and retry states remain accessible.
- No mobile component calculates money or builds a journal.
- Goal charts expose exact values and accessible legends rather than relying on color or width.
- Shared-account visualizations never combine active and shortfall allocations ambiguously.
- The UI shows no-data or insufficient-history states instead of invented forecasts.

