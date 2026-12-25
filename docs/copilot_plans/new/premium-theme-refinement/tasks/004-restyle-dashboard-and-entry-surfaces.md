**Status:** pending

# 004 - Restyle Dashboard and Entry Surfaces

[Back to plan](../plan.md)

## Prerequisites

- [003 - Implement shared theme roles](003-implement-shared-theme-roles.md)

## Goal

Apply the approved light/dark visual hierarchy to the dashboard and transaction entry experience.

## Files and packages to inspect

- [DashboardScreen.tsx](../../../../../apps/mobile/src/screens/DashboardScreen.tsx)
- [DashboardScreen.test.tsx](../../../../../apps/mobile/src/screens/DashboardScreen.test.tsx)
- [FastEntryScreen.tsx](../../../../../apps/mobile/src/screens/FastEntryScreen.tsx)
- [FastEntryScreen.test.tsx](../../../../../apps/mobile/src/screens/FastEntryScreen.test.tsx)
- [TransactionDetailScreen.tsx](../../../../../apps/mobile/src/screens/TransactionDetailScreen.tsx)

## Outcomes

- Dashboard uses one clear hero, supporting information, and flat ledger groups.
- Entry fields, segmented choice, save/cancel actions, date picker, validation, and busy states use
  the shared palette.
- Gold appears only as restrained emphasis or selected/highlight state.
- Existing data labels and actions remain unchanged.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/ui test`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- Dashboard and entry flows pass existing behavioral tests.
- Populated, empty, loading, validation, and success/error states remain readable.
- No accounting or navigation behavior changed.
