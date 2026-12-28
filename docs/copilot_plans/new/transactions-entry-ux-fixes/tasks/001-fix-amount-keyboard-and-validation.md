# 001 - Fix amount keyboard and validation

**Status:** pending

## Goal

Stop the keyboard from closing when the user taps the amount field after a failed Proceed. Clear each field's error only when that field is edited.

## Prerequisites

None. Can run in parallel with [002](002-add-field-trailing-slot.md).

Main plan: [../plan.md](../plan.md)

## Scope

- [FastEntryScreen.tsx](../../../../../apps/mobile/src/screens/FastEntryScreen.tsx) lines 186–221: remove the effect that calls `Keyboard.dismiss()` when an invalid field exists and the keyboard is visible. Move dismissal to the submit path only (already at lines 809–810 and 659–665).
- Scroll to, and focus, the first invalid field in `ENTRY_FIELD_ORDER` using the existing `ScrollView` ref pattern.
- Clear only the edited field's error from its `onChangeText` handler (amount at lines 1154–1172, and the same pattern for other fields).
- Add an accessibility announcement for the first invalid field.

## Invariants

- Validation rules and messages do not change (see [entryFormValidation.ts](../../../../../apps/mobile/src/screens/entryFormValidation.ts)).
- Submit still closes the keyboard.
- Amounts stay on the existing minor-unit path. No floating-point math is added.

## Test-first step

1. In [FastEntryScreen.test.tsx](../../../../../apps/mobile/src/screens/FastEntryScreen.test.tsx), add these failing tests:
   - Failed Proceed, then focus the amount field: `Keyboard.dismiss` is not called again.
   - Typing a valid amount clears only the amount error; another field's error remains.
   - Failed Proceed focuses the first invalid field.
2. Run `pnpm --filter @expense/mobile test -- FastEntryScreen` and confirm the new tests fail for the stated reasons.

## Implementation

Make the changes in the Scope section, then rerun the same test command until it passes.

## Verification

- `pnpm --filter @expense/mobile test -- FastEntryScreen` passes.
- `pnpm --filter @expense/mobile typecheck` passes.

## Completion criteria

- [ ] New tests written and failing before the change.
- [ ] Keyboard effect removed; submit dismissal kept.
- [ ] Per-field error clearing implemented.
- [ ] Focus and announcement for the first invalid field implemented.
- [ ] Tests and typecheck pass.
- [ ] Status set to `done` in this file and in [../plan.md](../plan.md) when this task is complete.
