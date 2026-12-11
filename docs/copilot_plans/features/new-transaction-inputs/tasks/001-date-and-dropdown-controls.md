# 001 — Add Date Picker and Dropdown Controls

## Goal

Replace the free-text financial-date field and visible option-chip lists on the new transaction
screen with a native date picker and accessible category, account, and payment-mode dropdowns.

## Scope

- Update `apps/mobile/src/screens/FastEntryScreen.tsx` to use a date-only picker and dropdown
  controls.
- Add a reusable accessible dropdown field to `packages/ui` and export it from
  `packages/ui/src/index.ts`.
- Add an Expo-compatible date-picker dependency to the mobile package only if needed, using Expo's
  SDK-compatible installation flow.
- Keep using `FinanceRepository.entryOptions` and `FinanceRepository.addTransaction`; do not move
  option loading or transaction persistence into UI components.
- Preserve the transaction type toggle and make its category selection valid for the active type.

## Dependencies and parallel work

- No prerequisites.
- Implement this task before task 002. Both tasks update the form layout, so they should not be
  parallelized.

## Areas to inspect

- `apps/mobile/src/screens/FastEntryScreen.tsx`
- `apps/mobile/src/data/types.ts`
- `packages/ui/src/components.tsx`
- `packages/ui/src/index.ts`
- `apps/mobile/package.json`
- `docs/architecture.md` for the local `YYYY-MM-DD` financial-date contract

## Implementation outcomes

- The date control launches a date-only native picker. Initialize it using the current local
  calendar date. Convert the selected date from local year/month/day components to `YYYY-MM-DD`;
  do not round-trip local midnight through UTC.
- Cancelling or dismissing the date picker preserves the prior date. Selecting a date updates the
  value shown by the form and passed unchanged to the repository.
- Category, account, and payment mode use a labeled dropdown field that opens a dismissible,
  scrollable selection list. Show the selected option, expose selection state and accessible labels,
  and close the list after selection or cancellation.
- Use the existing `{ id, name }` entry option contract. Do not infer or calculate accounting data
  in the dropdown component.
- When switching expense/income type, retain the category only if it exists in the newly active
  list; otherwise select that list's first available value or clear the selection.
- Preserve loading and no-options behavior: do not make an empty option field appear enabled or
  selectable.
- Leave persistence, transaction navigation, and exact-money parsing behavior unchanged.

## Focused tests and verification

- Add deterministic tests for date serialization around local date boundaries, unchanged date on
  picker cancellation, dropdown selection/cancellation, and category validity after switching
  transaction type.
- Verify controls expose meaningful accessible labels and selected state; include a focused
  accessibility assertion for the menu's dismiss/selection behavior.
- Run the mobile package's focused tests, then `pnpm typecheck` and `pnpm lint`.
- Run `pnpm test:accounting` only if implementation unexpectedly changes accounting behavior; this
  task should not.

## Documentation

- No accounting, schema, ADR, or roadmap documentation changes are expected. Keep the financial
  date's existing local-calendar contract intact.

## Completion criteria

- The screen has a date picker and three dropdown controls, with no free-text date entry or
  always-visible category/account/payment chips.
- The chosen date is represented and submitted exactly as `YYYY-MM-DD` for the selected local day.
- Type changes cannot leave a stale or cross-type category selected.
- New focused tests and required checks pass.
