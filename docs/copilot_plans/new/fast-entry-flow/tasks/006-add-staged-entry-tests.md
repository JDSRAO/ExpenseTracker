**Status:** pending

# 006 - Add Staged Entry Tests

[Back to plan](../plan.md)

## Dependencies

- [002 - Add capture stage](002-add-capture-stage.md)
- [003 - Organize details stage](003-organize-details-stage.md)
- [004 - Add review and confirmation](004-add-review-and-confirmation.md)
- [005 - Preserve advanced entry variants](005-preserve-advanced-entry-variants.md)

## Goal

Cover staged navigation and recovery with focused deterministic mobile tests.

## Files and packages to inspect

- [FastEntryScreen.test.tsx](../../../../../apps/mobile/src/screens/FastEntryScreen.test.tsx)
- [entryFormValidation.test.ts](../../../../../apps/mobile/src/screens/entryFormValidation.test.ts)
- [entryForm.test.tsx](../../../../../apps/mobile/src/screens/entryForm.test.tsx)

## Outcomes

- Test capture completion and invalid amount/type navigation.
- Test details validation and return-to-first-invalid-field behavior.
- Test review edit, cancel, busy, and submission-failure recovery.
- Test repeat drafts and unavailable choices.
- Test receipt add/remove and submission with a staged attachment.
- Test at least expense, income, transfer, card purchase, card repayment, and split variants.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/database test`
- `pnpm test:accounting`

## Completion criteria

- Tests fail without staged behavior and cover one edge case per supported variant.
- Tests assert user-visible behavior, not implementation-only state constants.
