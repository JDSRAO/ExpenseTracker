**Status:** pending

# 005 - Update Mobile Recovery States

[Back to plan](../plan.md)

## Dependencies

- [004 - Centralize recovery errors](004-centralize-recovery-errors.md)

## Goal

Replace raw database failures on core screens with calm, actionable recovery states.

## Files and packages to inspect

- [DashboardScreen.tsx](../../../../../apps/mobile/src/screens/DashboardScreen.tsx)
- [TransactionsScreen.tsx](../../../../../apps/mobile/src/screens/TransactionsScreen.tsx)
- [AccountsScreen.tsx](../../../../../apps/mobile/src/screens/AccountsScreen.tsx)
- [ReportsScreen.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.tsx)
- [FastEntryScreen.tsx](../../../../../apps/mobile/src/screens/FastEntryScreen.tsx)
- [components.tsx](../../../../../packages/ui/src/components.tsx)

## Outcomes

- Add consistent titles and recovery actions for database unavailable states.
- Explain retry consequences without exposing SQL implementation details.
- Keep entry save controls disabled until required choices can be loaded.
- Preserve existing successful-state and cancel behavior.
- Do not present a reset/database recreation action unless explicitly confirmed in a future
  destructive-recovery feature.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- Dashboard, transactions, accounts, reports, and fast entry use non-raw recovery copy.
- Retry refreshes the owning data query and explains when no action will lose entered data.
- Primary save controls remain disabled when the ledger cannot initialize.
