**Status:** pending

# 004 - Apply the Finora Identity to Mobile Surfaces

[Back to plan](../plan.md)

## Prerequisites

- [001 - Define the Finora Brand Contract](001-define-finora-brand-contract.md)
- [003 - Implement Shared Theme and Typography](003-implement-finora-theme.md)

## Goal

Apply Finora consistently to mobile navigation and key product surfaces without changing workflows
or ledger/report behavior.

## Files and packages to inspect

- [App.tsx](../../../../../apps/mobile/src/App.tsx)
- [DashboardScreen.tsx](../../../../../apps/mobile/src/screens/DashboardScreen.tsx)
- [TransactionsScreen.tsx](../../../../../apps/mobile/src/screens/TransactionsScreen.tsx)
- [SettingsScreen.tsx](../../../../../apps/mobile/src/screens/SettingsScreen.tsx)
- Shared UI components in [packages/ui/src](../../../../../packages/ui/src/)

## Test-first step

Update mobile navigation/layout and Settings brand tests before implementation. Add a deterministic
test for public name/tagline visibility and semantic gold/sage/red state rendering where those
components can be exercised.

Run `pnpm --filter @expense/mobile test` before implementation and confirm the new Finora assertions
fail for the current “Expense Tracker” behavior.

## Outcomes

- Replace visible product names and tagline placement with approved Finora copy.
- Apply gold primary/selected controls consistently.
- Apply sage to positive values and success feedback.
- Apply warm red to danger and negative states only.
- Preserve platform-native navigation, sheets, dialogs, and 44pt/48dp targets.
- Preserve loading, empty, validation, retry, offline, and destructive confirmation states.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- Key screens use shared Finora tokens and do not bypass them with hard-coded colors.
- Existing workflows remain behaviorally unchanged.
- Large-text, narrow-width, and dark/light states remain readable.
