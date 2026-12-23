**Status:** planned

# Fast Entry Flow

## Goal

Simplify transaction entry into a progressive mobile flow that first captures transaction type and
amount, then collects required details, and finally asks the user to review before posting.

## User value

Users can enter a common expense or income transaction quickly without seeing splits, card options,
transfer fields, receipt controls, and internal journal copy before they are relevant. Advanced
forms remain available, but only after the transaction type requires them.

## Scope

- Replace the single-screen transaction form with staged entry.
- Keep expense, income, transfer, card purchase, card repayment, repeat draft, split, and receipt
  behaviors represented.
- Preserve exact validation and posting behavior from the existing form.
- Add a review screen that summarizes the transaction without duplicating journal data.
- Preserve cancel/discard, validation recovery, keyboard, date, and unavailable-option states.
- Add focused mobile tests for navigation, required fields, advanced variants, and receipt behavior.

## Explicit exclusions

- No new transaction type or accounting behavior.
- No change to ledger builders, posting semantics, exact minor-unit parsing, or split validation.
- No changes to receipt storage, attachment limits, or repeat-draft contracts.
- No redesign of the dashboard or other screens.
- No database or migration changes.

## Assumptions

- The common fast-entry path is expense or income.
- “Capture” is amount plus transaction type; “Details” contains required category/account fields
  and optional merchant/date/note/split/receipt fields.
- Advanced transfer and card requirements are revealed only after choosing that transaction type.
- Review is a confirmation step, not a second form.
- Existing repository and ledger validation remain authoritative.

## Alternatives considered

1. **Keep the full form and collapse sections**
   - Trade-off: Minimal navigation change, but users still see many technical sections and optional
     controls on the initial screen.
2. **Use modal sheets for each field**
   - Trade-off: Compact per field, but increases interruption and is less predictable for complex
     transfer, split, and card flows.
3. **Two-stage entry with review**
   - Trade-off: Requires state and navigation changes, but produces the clearest common path while
     retaining advanced variants behind the selected type.

Recommended: Two-stage entry with review.

## Current behavior

Fast entry is implemented in
[FastEntryScreen.tsx](../../../../apps/mobile/src/screens/FastEntryScreen.tsx). It currently renders
transaction types, amount, merchant, date, split controls, category/account/payment-mode fields,
receipts, and save actions in one scrollable screen.

Validation is owned by
[entryFormValidation.ts](../../../../apps/mobile/src/screens/entryFormValidation.ts). The existing
test suite is
[FastEntryScreen.test.tsx](../../../../apps/mobile/src/screens/FastEntryScreen.test.tsx).
Entry continues to use exact money parsing and ledger package builders while the UI renders choices
and invokes repository methods. Repository and accounting boundaries are documented in
[architecture.md](../../../../docs/architecture.md) and
[accounting-rules.md](../../../../docs/accounting-rules.md).

## Proposed architecture

- Keep current state ownership in `FastEntryScreen`; add explicit entry stages rather than moving
  accounting logic into UI.
- Split rendering into small private stage components or reusable screen sections.
- Continue to use `validateEntryForm`, `validateCardEntryForm`, `validateTransferForm`, and
  `validateSplitAllocations` as validation authority.
- Continue to use `submit()` and repository posting APIs; review only dispatches an already-valid
  command.
- Preserve repeat-draft restoration and unavailable-selection messaging.
- Preserve receipt staging and attachment failure/recovery behavior.
- Keep transfer preview separate if transfer review requires source/destination/exchange details.

## User flow

1. Open fast entry in capture mode.
2. Select expense, income, or another transaction type.
3. Enter amount with a native or existing field.
4. Continue to details.
5. Complete only fields required or relevant to the chosen type.
6. Expand optional split, note, or receipt controls only when selected.
7. Continue to review.
8. Confirm and post; otherwise edit or cancel.

## State and recovery

- Loading: details controls and save/review remain disabled until entry choices load.
- Empty: explain missing account/category/card choices and provide navigation or retry.
- Validation: return to the first relevant field and keep the entered state.
- Receipt failure: keep the transaction draft and explain the next action.
- Repeat draft: show unavailable selections and require replacement before review/save.
- Cancel: preserve the existing discard confirmation when the draft contains data.
- Submission failure: remain on review and allow safe retry without duplicate submission.

## Accessibility

- Preserve 44pt iOS / 48dp Android touch targets.
- Give each stage a clear heading and concise context.
- Keep keyboard, focus, reading order, and validation scroll behavior aligned with visual order.
- Use text and state for errors, not accent color alone.
- Preserve `accessibilityRole="alert"` and live-region behavior for validation/submission errors.
- Preserve reduce-motion and back/cancel behavior.

## Risks

- Back navigation could lose or expose stale stage state.
- Review could inadvertently submit twice or hide a validation error.
- Transfer, split, cross-currency, and card variants require extra fields that must remain reachable.
- Repeat drafts may contain archived choices that need explicit replacement.
- Receipt attachment choices may become too hidden or not discoverable.
- Text scaling and keyboard height can break fixed-height capture layouts.

## Task list

1. [001 - Define staged entry state](tasks/001-define-staged-entry-state.md)
2. [002 - Add capture stage](tasks/002-add-capture-stage.md)
3. [003 - Organize details stage](tasks/003-organize-details-stage.md)
4. [004 - Add review and confirmation](tasks/004-add-review-and-confirmation.md)
5. [005 - Preserve advanced entry variants](tasks/005-preserve-advanced-entry-variants.md)
6. [006 - Add staged entry tests](tasks/006-add-staged-entry-tests.md)
7. [007 - Verify entry flow](tasks/007-verify-entry-flow.md)
8. [008 - Complete and archive plan](tasks/008-complete-and-archive-plan.md)

## Acceptance criteria

- **AC1:** Common entry starts with transaction type and amount, not the full form.
- **AC2:** Required and optional details are grouped without changing validation behavior.
- **AC3:** Advanced transfer, card, split, cross-currency, repeat, and receipt behaviors remain usable.
- **AC4:** Review summarizes the user-entered transaction before posting.
- **AC5:** Validation and submission failures preserve draft state and provide a safe next action.
- **AC6:** Back, cancel, discard, loading, empty, keyboard, and text-scaling behavior remain usable.
- **AC7:** Existing exact-money and immutable-ledger posting behavior remains unchanged.

## Traceability

| Acceptance criterion | Task | Verification |
| --- | --- | --- |
| AC1 | [001 - Define staged entry state](tasks/001-define-staged-entry-state.md), [002 - Add capture stage](tasks/002-add-capture-stage.md) | Focused screen tests and live capture walkthrough |
| AC2 | [003 - Organize details stage](tasks/003-organize-details-stage.md), [006 - Add staged entry tests](tasks/006-add-staged-entry-tests.md) | Details-stage tests and validation assertions |
| AC3 | [005 - Preserve advanced entry variants](tasks/005-preserve-advanced-entry-variants.md) | Existing variant tests plus focused regressions |
| AC4 | [004 - Add review and confirmation](tasks/004-add-review-and-confirmation.md) | Review state test and live confirmation walkthrough |
| AC5 | [004 - Add review and confirmation](tasks/004-add-review-and-confirmation.md), [006 - Add staged entry tests](tasks/006-add-staged-entry-tests.md) | Failure and retry tests |
| AC6 | [007 - Verify entry flow](tasks/007-verify-entry-flow.md) | Mobile tests, narrow layouts, text scaling, keyboard |
| AC7 | [005 - Preserve advanced entry variants](tasks/005-preserve-advanced-entry-variants.md), [007 - Verify entry flow](tasks/007-verify-entry-flow.md) | `pnpm test:accounting`, mobile suite, ledger invariants |
