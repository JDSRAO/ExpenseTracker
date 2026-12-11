# New Transaction Input Controls and Validation Navigation

## Goal and user value

Make the new transaction form easier to complete and recover from by providing a date picker for
the financial date, dropdown-style selectors for category, account, and payment mode, and automatic
scrolling to the first invalid control on submit.

## Scope

- Replace the editable financial-date text field with a date-only picker.
- Replace the category, account, and payment-mode option-chip lists with accessible dropdown
  controls.
- Show field-level validation errors and scroll to the first invalid control in visual form order.
- Preserve the current offline transaction submission path and selected transaction type behavior.

## Exclusions

- No changes to transaction accounting, exact-money handling, repository commands, journal
  persistence, or database schema.
- No transaction history or detail-screen changes.
- No roadmap status change: this document is a plan, not an implementation.
- No broad redesign or new transaction types.

## Assumptions and open questions

- The picker selects a calendar date, not a time. The initial selection is today's local calendar
  date, and the persisted value remains the selected `YYYY-MM-DD` string.
- Category options continue to follow the selected expense/income type. Switching type must not
  leave a category selected if it is not in the newly active category list.
- Dropdowns open an accessible selection list, show the current selection, and close after a choice
  or explicit cancellation.
- Validation errors should be attached to their corresponding controls. When multiple controls are
  invalid, scroll to the earliest one in visual order; do not silently discard or disguise
  unclassified repository errors.

## Current behavior and source of truth

- `apps/mobile/src/screens/FastEntryScreen.tsx` implements the new transaction screen. It uses a
  free-text financial date, renders category/account/payment choices as wrapping buttons, and shows
  only an amount-specific inline error; other errors appear below the controls.
- `apps/mobile/src/data/sqliteRepository.ts` supplies the account, category, and payment-mode
  options and validates selections when adding a transaction.
- `apps/mobile/src/data/types.ts` represents entry options as `{ id, name }` values and keeps the
  transaction date as a string.
- `packages/validation/src/records.ts` requires a valid calendar date in `YYYY-MM-DD` form.
- `docs/architecture.md` specifies that financial dates retain the selected local calendar date and
  are not shifted through device time zones.
- `docs/accounting-rules.md` and `docs/architecture.md` remain authoritative. This UI-only change
  must not add accounting calculations or change durable accounting assumptions.

## Proposed ownership and data flow

- `apps/mobile/src/screens/FastEntryScreen.tsx` remains the screen owner and continues to load
  options and submit through `FinanceRepository`.
- Add a reusable accessible dropdown field to `packages/ui` and export it through the package
  barrel. The screen will pass the existing typed entry options and selected IDs; the control will
  return only the selected ID.
- Use an Expo-compatible native date picker from the mobile app. Convert picker dates using local
  calendar components to the existing `YYYY-MM-DD` contract; never derive the selected financial
  date by converting local midnight through UTC.
- Keep date and option selection in the UI layer. `repository.addTransaction` remains the authority
  for validating and posting; no new accounting calculations or persistence fields are needed.
- Track form-field errors and control layout positions in the screen. After validation, scroll the
  existing `ScrollView` to the first invalid control according to the form's visible order.

## End-to-end UX flow and states

1. The form opens with today's local date and the existing default expense, category, account, and
   payment-mode selections when available.
2. The user taps the financial-date control, selects a calendar day, and confirms it. Cancelling
   leaves the previously selected date unchanged.
3. The user opens Category, Account, or Payment mode, sees the available labels and selected item,
   chooses one, and returns to the form with the new value visible.
4. Changing between expense and income updates the category list and selects a valid category for
   that type, or leaves the field unselected when no options exist.
5. On save, invalid input is shown inline at its field. If more than one field is invalid, the form
   scrolls to the first invalid control in visual order, beginning with amount, description,
   financial date, category, account, and payment mode. The error remains perceivable to assistive
   technology.
6. While options are loading, controls and save behavior retain clear disabled/busy states. Empty
   option sets must not look selectable. A repository/storage failure remains visible as a general
   error with a retry/edit path and must not be presented as a successful save.
7. A valid submission continues to use the existing offline repository and navigates to transaction
   details only after the save succeeds.

## Risks and recovery

- **Date/time-zone conversion:** Local date components must be serialized directly to `YYYY-MM-DD`;
  test boundary dates and avoid UTC date shifts.
- **Platform picker differences:** Confirm/dismiss behavior varies by platform. Verify the same
  stored date and unchanged-on-cancel behavior on supported platforms.
- **Type-dependent category options:** Reset or clear a stale category when the transaction type
  changes; do not submit an ID from the other category type.
- **Scrolling with keyboard and menus:** Measure controls relative to the form scroll view, scroll
  after validation state is committed, and ensure the field/error is not obscured by the keyboard
  or picker modal.
- **Error classification:** Client-side validation should identify known field errors before submit.
  Unexpected repository errors must remain visible as general errors rather than being assigned to
  an unrelated field.
- **Accessibility:** Dropdowns need labels, selected state, dismissible menus, and adequate touch
  targets. Field errors must be associated with their inputs and announced; scrolling must not
  depend on color alone.

## Schema and documentation effects

No schema, migration, ADR, data-dictionary, or accounting-rule changes are expected. The
`YYYY-MM-DD` financial-date contract is unchanged. Do not edit `docs/roadmap.md` until the feature is
actually implemented.

## Ordered tasks and dependencies

1. **001 — Add date picker and dropdown controls.** Implement the date-only selection and accessible
   category/account/payment dropdowns. This establishes the final control layout and validation
   surfaces.
2. **002 — Scroll to the first invalid control.** Add field-specific validation presentation and
   deterministic first-error scrolling against the completed form layout. Depends on task 001
   because it anchors errors and scrolling to those controls.

The tasks are intentionally sequential because both change the form's controls and layout.

## Feature acceptance criteria

- Financial date can be selected with a date picker and is submitted as the exact selected local
  `YYYY-MM-DD` date.
- Category, account, and payment mode each expose a dropdown selection experience rather than
  always-visible option chips.
- Expense/income changes keep the selected category valid for the active type.
- Submitting with multiple invalid fields displays field errors and scrolls the first invalid
  control in visual order into view.
- Successful offline save, transaction detail navigation, and exact-money behavior are unchanged.
- Loading, empty, cancel, validation, and persistence-failure states remain understandable and
  accessible.
