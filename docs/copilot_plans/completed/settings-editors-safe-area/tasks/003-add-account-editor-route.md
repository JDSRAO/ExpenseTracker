**Status:** done

# 003 - Add Account Editor Route

[Back to plan](../plan.md)

## Dependencies

- [001 - Establish safe-area shell](001-establish-safe-area-shell.md)
- [002 - Categorize Settings and add About](002-categorize-settings-and-add-about.md)

## Goal

Move account create/edit from inline cards to a dedicated typed stack route while preserving
existing account validation and immutable classification/currency restrictions.

## Prerequisites

Task 001 and task 002 establish navigation and shared layout conventions.

## Files and packages to inspect

- [AccountsScreen.tsx](../../../../../apps/mobile/src/screens/AccountsScreen.tsx)
- [AccountsScreen.test.tsx](../../../../../apps/mobile/src/screens/AccountsScreen.test.tsx)
- [accounts.ts](../../../../../apps/mobile/src/data/accounts.ts)
- [navigation/types.ts](../../../../../apps/mobile/src/navigation/types.ts)
- [App.tsx](../../../../../apps/mobile/src/App.tsx)
- `@expense/database` and `@expense/validation` account contracts

## Outcomes

- Add `AccountEditor: { accountId?: string }` to the root-stack route list.
- Move account create/edit fields out of `AccountsScreen` into `AccountEditorScreen`.
- Pre-fill existing account values and keep account type, classification, currency, and credit-card
  relationship fixed after creation.
- Render immutable account identity fields as read-only text with a fixed-after-creation
  explanation in edit mode; do not render account-type dropdown options for existing accounts.
- Retain existing repository create/update calls and validation behavior.
- Keep Add account, reconciliation, card statements, history, and archive actions in the list/detail
  flow.
- Add accessible unsaved-change confirmation for Cancel, header back, gesture, route change, and
  Android hardware back.
- Preserve entered values on Keep editing and discard only the draft on Discard changes.
- Disable Save while pending and preserve values on repository failure.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- Accounts remain create/edit/archive capable through the existing repository contracts.
- Currency and classification restrictions remain unchanged.
- Unsaved-change behavior is covered by focused tests.
- No accounting calculations are introduced in React Native components.
