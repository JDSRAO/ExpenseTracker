# 005 - Align Transactions Offset

**Status:** pending

Back to [plan](../plan.md). Prerequisites: none.

## Goal

Make the Transactions screen start at the same top offset as Accounts, Budgets, and Reports.

## Scope

- [TransactionsScreen.tsx](../../../../../apps/mobile/src/screens/TransactionsScreen.tsx) line 209:
  `<Screen>` uses default padding.
- Reference: `Screen` in [components.tsx](../../../../../packages/ui/src/components.tsx) (lines
  140–165) and the `padded={false}` usage in AccountsScreen, BudgetsScreen, and ReportsScreen.

## Implementation

- Set `padded={false}` on Transactions `Screen`, matching Accounts, Budgets, and Reports.
- Add `spacing.lg` horizontal padding to the content container, as today.
- Set the list's bottom padding to clear the tab bar, using the same approach as Reports
  (`max(112, tabBarHeight + 48)`). `padded` previously supplied the bottom inset, so this must be
  preserved, or the last rows will sit under the tab bar.
- Accepted verification is code-based: confirm the `Screen` props match Accounts, Budgets, and
  Reports in code review, and note the expected offset in the task result.
- Follow-up (not a blocker): when the tester's screenshot arrives, compare it against the fix. If a
  gap remains, open a follow-up task with a device measurement.

## Tests

- `pnpm --filter @expense/mobile test`: layout test covers the Transactions screen.

## Completion criteria

- [ ] Transactions uses `padded={false}` with the same bottom-inset handling as Reports.
- [ ] Code review confirms the offset matches the other tabs.
- [ ] `pnpm --filter @expense/mobile test` passes.
