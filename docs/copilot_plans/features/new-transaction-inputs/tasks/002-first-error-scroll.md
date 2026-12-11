# 002 — Scroll to the First Invalid Control

## Goal

Make submit-time validation actionable by associating errors with their controls and scrolling the
new transaction form to the earliest invalid control.

## Scope

- Update `apps/mobile/src/screens/FastEntryScreen.tsx` after task 001 establishes the date picker,
  dropdown controls, and final form layout.
- Add focused tests for field-error selection and scroll targeting.
- Preserve general error presentation for failures that cannot safely be attributed to one field.

## Dependencies and parallel work

- Depends on task 001: error anchors and scroll measurements must correspond to the final controls.
- Do not parallelize with task 001 because both modify the same screen and form structure.

## Areas to inspect

- `apps/mobile/src/screens/FastEntryScreen.tsx`
- `packages/ui/src/components.tsx` and the dropdown control introduced by task 001
- `apps/mobile/src/data/sqliteRepository.ts` for existing repository validation messages
- `packages/validation/src/records.ts` for the financial-date validation contract

## Implementation outcomes

- Replace substring-based error rendering with explicit field-error state for the form's validated
  controls. Keep the control order aligned with the visible form: amount, description, financial
  date, category, account, then payment mode.
- Validate the relevant form values before persistence and associate known failures with the
  corresponding control. Keep unexpected save/repository errors visible as general errors instead
  of suppressing them or attaching them to an unrelated control.
- Identify the first invalid control by visual order, not by error arrival order. Measure each
  control relative to the form's `ScrollView` and scroll it into view after the updated error state
  renders.
- Ensure the focused control and inline error are not obscured by the keyboard. Do not automatically
  open a dropdown or date picker as a substitute for scrolling.
- Preserve all applicable field errors when multiple values are invalid, and make field/error
  associations perceivable to screen readers.
- Keep a valid submit on the existing `addTransaction` flow; navigate to detail only after it
  succeeds.

## Focused tests and verification

- Add deterministic tests where multiple fields are invalid and assert that the earliest control in
  visual order is the scroll target.
- Cover a later-only field error, clearing the corrected error on resubmission, and an unclassified
  repository failure remaining visible as a general error.
- Exercise the form on supported mobile platforms with the keyboard visible to verify that the
  first invalid control and its message remain reachable.
- Run the focused mobile tests, then `pnpm typecheck` and `pnpm lint`.
- Run `pnpm test:accounting` only if implementation unexpectedly changes accounting behavior; this
  task should not.

## Documentation

- No accounting, schema, ADR, or roadmap documentation changes are expected.

## Completion criteria

- A failed submit displays errors at the relevant controls.
- With multiple invalid controls, the screen scrolls to the earliest invalid control according to
  visible form order.
- Unexpected persistence failures remain clear and recoverable without a false success state.
- Focused tests and required checks pass.
