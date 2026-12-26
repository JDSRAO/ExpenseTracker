# 006 - Account Actions Menu

**Status:** pending

Back to [plan](../plan.md). Prerequisites: 002 (both edit
[App.tsx](../../../../../apps/mobile/src/App.tsx), so they must not run in parallel).

## Goal

Replace inline expand and reconcile controls in the Accounts list with a row plus an ellipsis button
that opens a bottom sheet of actions. "View account summary" opens a new read-only Account summary
screen.

## Scope

- [AccountsScreen.tsx](../../../../../apps/mobile/src/screens/AccountsScreen.tsx): inline expand
  (around line 150) and reconcile action (around line 230).
- Bottom sheet pattern from
  [WorkspaceSwitcherSheet.tsx](../../../../../apps/mobile/src/components/WorkspaceSwitcherSheet.tsx)
  (`Modal`). Create a new `AccountActionsSheet` in `apps/mobile/src/components/`. No shared sheet
  abstraction.
- New `AccountSummary` screen in `apps/mobile/src/screens/`, registered as a stack screen in
  [App.tsx](../../../../../apps/mobile/src/App.tsx) with params `{ accountId: string }` and a native
  title (for example "Account summary").
- Reconcile route: `navigation.navigate("Reconciliation", { accountId })`, as already used at
  [AccountsScreen.tsx](../../../../../apps/mobile/src/screens/AccountsScreen.tsx) line 310.

## Implementation

- Each account row shows name and balance. The ellipsis button has the accessible label
  "Account actions" and a minimum touch target.
- The sheet lists "View account summary", "Reconcile account", and "Cancel". "View account summary"
  navigates to `AccountSummary` with `{ accountId }`. "Reconcile account" navigates to
  `Reconciliation` with `{ accountId }`.
- Close the sheet on action, on Cancel, and on Android back.
- `AccountSummary` is read-only. It shows the account name, type, and current balance, plus recent
  activity for that account. It reads existing repository data and does no money arithmetic in UI
  code. Its data source must be confirmed in code before implementation starts; if no existing
  query returns recent activity for one account, add it in `packages/reporting` as a tested
  aggregate, not in the screen.
- `AccountSummary` has loading, error, and loaded states, and a native back arrow. It has no edit
  controls; editing stays in `AccountEditor`.

## Tests

- `pnpm --filter @expense/mobile test`: ellipsis opens the sheet; "View account summary" navigates
  to `AccountSummary` with the account id; "Reconcile account" navigates to `Reconciliation` with
  the account id; labels are exposed to the screen reader; the sheet closes on Cancel and back.
- `AccountSummary` renders loading, error, and loaded states for the selected account.

## Completion criteria

- [ ] No inline expand or reconcile controls remain.
- [ ] `AccountSummary` route is registered in `App.tsx` and reachable from the sheet.
- [ ] Sheet is keyboard, screen reader, and back-button accessible.
- [ ] `pnpm --filter @expense/mobile test` and `typecheck` pass.
