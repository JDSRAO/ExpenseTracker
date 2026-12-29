# Transactions and Entry UX Fixes

**Status:** completed

## Goal and user value

Fix two user-reported usability problems and improve the transactions search and filter controls:

1. On the add-transaction screen, tapping the amount field after a failed Proceed snaps the keyboard shut, so the user cannot fix the error directly.
2. On the transactions screen, search and filters are split across separate controls. Users want to clear search text and open filters from the search field, and they need to see which filters are active without spending extra vertical space.

## Scope

- `FastEntryScreen` keyboard and validation behavior for the amount field and other entry fields.
- A trailing-slot option on the shared `Field` component in `packages/ui`.
- Transactions search field: clear button, filter icon with active-count badge, accessible labels.
- Replace the applied-filter chip row with a one-line summary that groups active filters by type.
- Tests for the new behavior.

## Exclusions

- No change to ledger, posting, validation rules, or money arithmetic. Validation messages and rules stay the same.
- No change to the filter query model in `transactionFilters.ts` or the filter sheet's behavior, apart from the entry point and active-state indicator.
- No search debounce. Search stays live per keystroke.
- No changes to `docs/roadmap.md`.
- No new dependencies.

## Assumptions and decisions

- Clearing an amount error happens only for the field the user edits. Other errors remain until the next submit (approved).
- The filter bottom sheet is reviewed first. It already groups options under labeled sections (Transaction types, Categories, Account, Direction, date). Its sections are in [TransactionsScreen.tsx](../../../../apps/mobile/src/screens/TransactionsScreen.tsx) around lines 358–480. The summary must use the same type labels.
- The `Keyboard.dismiss()` call on Proceed stays. The keyboard should close only on submit, not when focusing an invalid field. Focus moves to the first invalid field instead.
- Hit targets for new icon controls must be at least 44×44 pt.

## Current behavior (verified)

- [FastEntryScreen.tsx](../../../../apps/mobile/src/screens/FastEntryScreen.tsx) lines 186–221: keyboard listeners plus an effect that calls `Keyboard.dismiss()` whenever `firstInvalidField` exists and the keyboard is visible. Focusing the amount field re-triggers the effect, which causes the snap-shut. The effect returns early when the keyboard is visible, so it never scrolls to the invalid field.
- [FastEntryScreen.tsx](../../../../apps/mobile/src/screens/FastEntryScreen.tsx) lines 1154–1172: the amount `Field` uses `onChangeText={setAmount}`. `setFieldErrors({})` resets only on success or navigation, so an amount error stays visible after the user types a value.
- [FastEntryScreen.tsx](../../../../apps/mobile/src/screens/FastEntryScreen.tsx) lines 809–810 and 659–665: submit calls `Keyboard.dismiss()`. This is intended.
- [TransactionsScreen.tsx](../../../../apps/mobile/src/screens/TransactionsScreen.tsx) lines 211–237: search `Field` with no clear button, then a row with the "Filters (n)" button and "Clear all". The screen-reader label is "Filters, N active". The count is shown only in text.
- [TransactionsScreen.tsx](../../../../apps/mobile/src/screens/TransactionsScreen.tsx) lines 755–800 (`AppliedFilterChips`): chips use a fixed group order (type, category, account, direction, date) but show only values, with no type label. A category and an account with the same name look identical. The remove label is "Remove X filter".
- [components.tsx](../../../../packages/ui/src/components.tsx) around lines 600–625: the shared `Field` has no trailing slot.

## Architecture and ownership

- Keyboard and validation: [FastEntryScreen.tsx](../../../../apps/mobile/src/screens/FastEntryScreen.tsx), with [entryFormValidation.ts](../../../../apps/mobile/src/screens/entryFormValidation.ts) unchanged (it already provides `ENTRY_FIELD_ORDER`).
- Shared input slot: [components.tsx](../../../../packages/ui/src/components.tsx). The new `trailing` prop is optional, so existing callers do not change.
- Transactions search and filters: [TransactionsScreen.tsx](../../../../apps/mobile/src/screens/TransactionsScreen.tsx), with [transactionFilters.ts](../../../../apps/mobile/src/screens/transactionFilters.ts) reused for counts and labels.
- No durable schema changes, so no ADR or migration is needed.

## UX flow and states

### Add transaction: amount validation

- Proceed with a missing amount: the form does not submit, the keyboard closes, focus moves to the amount field, and the field shows its error message with an accessibility announcement.
- Tap the amount field after the error: the keyboard stays open, and the caret is in the field.
- Type a valid value: the amount error clears. Other field errors stay until the next Proceed.
- Proceed with several invalid fields: focus moves to the first invalid field in `ENTRY_FIELD_ORDER`.

### Transactions: search and filters

- Search field idle: search icon, placeholder text, and a filter icon button inside the field's trailing area.
- Typing: a clear button (accessible label "Clear search") appears in the field. Tapping it clears the text and keeps focus in the field.
- Filters active: the filter icon shows a filled state and a count badge. Its label reads "Filters, N active". With no active filters, it reads "Filters".
- Applied filter summary: one line below the search, for example "Type: Expense · Category: Food +1 · Account: Cash". It is grouped by type, in a fixed order, and it truncates instead of growing into a row of chips. A "Clear all" action is on the same line.
- Empty results with filters: the existing empty state is unchanged. The summary still shows the active filters.

## Risks and edge cases

- Keyboard behavior differs between iOS and Android. Manual checks are needed on both.
- Scroll-to-field must work inside the existing `ScrollView` on the entry screen.
- Truncated summaries must keep full filter text available to screen readers.
- Shared `Field` changes affect other screens. The trailing slot must be purely additive.
- Filter counts must match the query model, so the badge does not drift from the actual filtering.

## Accessibility

- Clear button and filter icon each have a label and a role of `button`, with a 44×44 pt minimum hit area.
- The amount error is announced when Proceed fails, through the existing error text plus an accessibility announcement.
- The filter summary uses a text label, not color alone, to show the filter type.

## Ordered tasks

1. [001 - Fix amount keyboard and validation](tasks/001-fix-amount-keyboard-and-validation.md). No prerequisites. Can run in parallel with 002.
2. [002 - Add Field trailing slot](tasks/002-add-field-trailing-slot.md). No prerequisites. Can run in parallel with 001.
3. [003 - Add search clear and filter icon](tasks/003-add-search-clear-and-filter-icon.md). Depends on 002 because the filter icon and clear button use the `trailing` slot.
4. [004 - Add applied filter summary](tasks/004-add-applied-filter-summary.md). Depends on 003 because it replaces the chip row and the "Clear all" placement that 003 adjusts.
5. [005 - Add transactions screen tests](tasks/005-add-transactions-screen-tests.md). Depends on 003 and 004.
6. [006 - Complete and archive plan](tasks/006-complete-and-archive-plan.md). Depends on 001, 002, 003, 004, and 005.

## Feature-level acceptance criteria

| ID  | Criterion | Tasks | Verification |
| --- | --- | --- | --- |
| AC1 | Tapping the amount field after a failed Proceed keeps the keyboard open. | 001 | `FastEntryScreen.test.tsx` regression test |
| AC2 | Failed Proceed closes the keyboard, focuses the first invalid field, and announces the error. | 001 | `FastEntryScreen.test.tsx` test |
| AC3 | Editing a field clears only that field's error. | 001 | `FastEntryScreen.test.tsx` test |
| AC4 | `Field` accepts an optional `trailing` slot, and existing callers are unchanged. | 002 | `packages/ui` test and typecheck |
| AC5 | The search field shows a clear button when text is present, and tapping it clears the text. | 003, 005 | `TransactionsScreen.test.tsx` |
| AC6 | The filter icon shows a count badge and an accessible "N active" label when filters are active. | 003, 005 | `TransactionsScreen.test.tsx` |
| AC7 | The applied filter summary is one line, grouped by type, and has a working "Clear all". | 004, 005 | `TransactionsScreen.test.tsx` |
| AC8 | Typecheck, lint, and tests pass for the touched packages. | 006 | Commands listed in task 006 |

## Open items

- Confirm the final summary separator and truncation behavior when the design is reviewed on a device.
- Confirm whether the filter icon should live in the search field or beside it. The approved design puts it inside the field.
