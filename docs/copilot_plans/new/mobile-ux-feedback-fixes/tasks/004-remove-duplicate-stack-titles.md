# 004 - Remove Duplicate Stack Titles

**Status:** pending

Back to [plan](../plan.md). Prerequisites: none.

## Goal

Show each stack screen title once, in the native header.

## Scope

- [CategoriesScreen.tsx](../../../../../apps/mobile/src/screens/CategoriesScreen.tsx) line 213:
  remove `<WorkspaceHeader title="Categories" />`. The native title is "Manage categories"
  ([App.tsx](../../../../../apps/mobile/src/App.tsx) line 357), so it stays as the single title.
- [WorkspaceSettingsScreen.tsx](../../../../../apps/mobile/src/screens/WorkspaceSettingsScreen.tsx)
  line 138: remove the in-body "Workspace settings" title.
- Confirmed duplicates (native title matches the in-body title), from the audit:
  - [SettingsScreen.tsx](../../../../../apps/mobile/src/screens/SettingsScreen.tsx) line 527
    ("Settings", App.tsx line 318).
  - [AboutScreen.tsx](../../../../../apps/mobile/src/screens/AboutScreen.tsx) line 47 ("About",
    App.tsx line 328).
  - [GoalsScreen.tsx](../../../../../apps/mobile/src/screens/GoalsScreen.tsx) line 231 ("Savings
    and debt goals", App.tsx line 382).
  - [RecurringTransactionsScreen.tsx](../../../../../apps/mobile/src/screens/RecurringTransactionsScreen.tsx)
    line 301 ("Recurring transactions", App.tsx line 387).
  - [PaymentModesScreen.tsx](../../../../../apps/mobile/src/screens/PaymentModesScreen.tsx) line 185.
    Its native title is "Manage payment modes" (App.tsx line 362), the same pattern as Categories.
- Not changed: tabs (Reports, Transactions, Budgets, Accounts; `headerShown: false`) and
  [ReconciliationScreen.tsx](../../../../../apps/mobile/src/screens/ReconciliationScreen.tsx), which
  has no in-body title.

## Implementation

- Remove the in-body title elements. Before each removal, check the `WorkspaceHeader` props and
  keep any non-title content, such as actions or controls, by moving it into the body.
- Do not change tab screens (`headerShown: false`).

## Tests

- `pnpm --filter @expense/mobile test`: each changed screen renders no in-body title.
- `pnpm --filter @expense/mobile typecheck` passes.

## Completion criteria

- [ ] Each confirmed duplicate shows one title, in the native header.
- [ ] Any non-title header content removed with a title is kept or moved.
- [ ] Audit list above is recorded in the task result, including screens with no change.
- [ ] Tests above pass.
