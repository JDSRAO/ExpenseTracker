**Status:** planned

# Concise Single-Screen Transaction Entry

## Goal and user value

Make adding a transaction faster and less visually dense by keeping all five supported types on
one entry flow: Expense, Income, Transfer, Card purchase, and Card repayment. Common types remain
easy to switch with top tabs or deliberate swipe; specialized card types use an explicit More
selection sheet. Required details stay visible while merchant, split, note, and receipt controls
remain discoverable in More details.

## Scope

- Keep the existing `FastEntry` modal route and a single screen.
- Replace the current wrapped transaction-type choice row and separate capture/details stages with
  one scrollable entry layout.
- Add accessible top tabs for Expense, Income, Transfer, and More.
- Add a selection sheet or menu for Card purchase and Card repayment.
- After selecting a card type, show that selected card type as the active top tab.
- Allow deliberate horizontal swipe between Expense, Income, and Transfer.
- Preserve amount, date, merchant, note, and compatible selections during type switches.
- Clear incompatible category, split, card, transfer, exchange-rate, and fee state visibly.
- Retain the final review/confirmation step and duplicate-submit protection.
- Preserve loading, empty, retry, repeat-draft, receipt, cancel/discard, and submission-failure states.

## Explicit exclusions

- No new transaction type or accounting behavior.
- No changes to exact-money parsing, ledger builders, posting semantics, or split validation.
- No database migration or repository contract change.
- No redesign of transaction detail, history, dashboard, settings, or reporting.
- No roadmap status change.

## Assumptions

- Expense, Income, and Transfer are the only types that support swipe switching.
- Card purchase and Card repayment require explicit selection through More.
- Tapping a top tab remains the primary and accessible interaction.
- Compatible draft values survive a type switch; incompatible values are cleared and disclosed.
- More details remains optional, but validation expands it when a required or invalid field is
  inside it.
- The existing review stage remains the final confirmation stage for all types.

## Current behavior and source of truth

- [FastEntryScreen.tsx](../../../../apps/mobile/src/screens/FastEntryScreen.tsx) owns entry state,
  option loading, validation, type switching, receipts, and posting.
- [entryFormValidation.ts](../../../../apps/mobile/src/screens/entryFormValidation.ts) owns field
  errors and stage guard contracts.
- [FastEntryScreen.test.tsx](../../../../apps/mobile/src/screens/FastEntryScreen.test.tsx) covers
  capture, details, variants, review, repeat, receipt, cancellation, and submission behavior.
- [architecture.md](../../../../docs/architecture.md) requires UI to compose domain and ledger
  services without moving accounting calculations into React Native.
- [accounting-rules.md](../../../../docs/accounting-rules.md) defines exact minor units and
  immutable posted journal behavior.

## Proposed architecture

- Keep screen state and repository calls in `FastEntryScreen`.
- Add a typed top tab selection contract that maps Expense, Income, Transfer, Card purchase, and
  Card repayment to the existing `type` state.
- Reuse existing exact validation functions instead of duplicating field rules in UI state.
- Extract private UI sections or a reusable top-type control only if it keeps state transitions
  readable and testable.
- Reuse the existing dropdown, date, field, button, and screen primitives.
- Keep swipe gesture state independent from form field state.
- Preserve review as a stage and keep submission in the existing guarded `submit()` path.

## End-to-end UX flow

1. Open Fast Entry with Expense selected and the amount control focused.
2. The user enters amount and uses taps or deliberate swipe for Expense, Income, or Transfer.
3. Required type-specific fields are shown directly in the form.
4. More details contains merchant, split controls, note, and receipts.
5. The More control opens Card purchase or Card repayment explicitly.
6. Selecting a card type replaces More with the selected card-type top tab.
7. Switching type preserves compatible values and explains cleared incompatible values.
8. Review validates the complete draft, expands hidden invalid sections, and scrolls to the first
   visible error.
9. Review summarizes amount, currency, type, category or split, account/card relationships, date,
   merchant, note, and receipts.
10. Confirm and post preserves existing duplicate-submission and failure-retry behavior.

## State and recovery

- Loading: top tabs and save/review remain unavailable until entry choices are ready or clearly
  expose retry.
- Empty: explain missing accounts/categories/cards and provide a usable next action.
- Validation: attach errors to fields and scroll to the earliest invalid visible control.
- Hidden errors: expand More details or the relevant type-specific section before scrolling.
- Repeat draft: restore only available selections and require replacement for archived choices.
- Cancellation: retain the existing discard confirmation when entered draft data exists.
- Submission failure: remain on review, preserve the draft, and allow a safe retry.
- Success: navigate to transaction detail only after the transaction is saved.

## Accessibility

- Implement top types as accessible buttons, not gesture-only controls.
- Expose role, label, selected state, and type-change announcements.
- Maintain 48dp touch targets and visible text scaling.
- Preserve reading order: type, amount, required fields, More details, review action.
- Do not rely on underline or color alone for selected state.
- Add live announcements for type switches and cleared incompatible selections.
- Preserve keyboard, picker, and first-error scroll behavior.

## Risks

- Swipe gestures can conflict with horizontal dropdown or picker interactions.
- Card labels and top-tab replacement can become ambiguous or truncate with large text.
- Switching types may discard selected values silently or expose stale review state.
- Consolidating stages may hide advanced fields or make the screen too long.
- Hidden validation can leave users at a form section without a visible error.
- Gesture implementation could introduce platform dependency or motion sensitivity.

## Ordered tasks

1. [001 - Define type-switch state](tasks/001-define-type-switch-state.md) — define the tab/sheet/swipe
   contract and incompatible-state reset behavior.
2. [002 - Add transaction-type selector](tasks/002-add-transaction-type-selector.md) — implement the
   four-control top strip and card-type sheet using the existing state contract.
3. [003 - Consolidate entry layout](tasks/003-consolidate-entry-layout.md) — combine capture/details
   into one concise scrollable form with required and optional sections.
4. [004 - Improve review confirmation](tasks/004-improve-review-confirmation.md) — retain guarded
   review, add clear financial consequences, and preserve retry/duplicate protection.
5. [005 - Add focused mobile tests](tasks/005-add-focused-mobile-tests.md) — test taps, swipe,
   sheet, state resets, validation, disclosure, cancellation, and submission.
6. [006 - Verify transaction-entry flow](tasks/006-verify-transaction-entry-flow.md) — run mobile,
   workspace, accounting, and visual/accessibility verification.
7. [007 - Complete and archive plan](tasks/007-complete-and-archive-plan.md) — depend on every
   preceding task, audit statuses and verification, then move this plan folder.

## Feature acceptance criteria

- **AC1:** All five transaction types are reachable within one Fast Entry screen.
- **AC2:** Expense, Income, and Transfer support taps and deliberate swipe switching.
- **AC3:** Card purchase and Card repayment use explicit More-sheet selection.
- **AC4:** The active type is visible, readable, and announced to assistive technology.
- **AC5:** Compatible values survive type switches; incompatible selections are cleared explicitly.
- **AC6:** Required fields stay visible and validation expands/scrolls to the first invalid field.
- **AC7:** Review shows amount, currency, type, account/category relationship, date, optional
  context, and posting consequence.
- **AC8:** Posting is disabled during save and cannot execute twice.
- **AC9:** Loading, empty, retry, repeat, cancel, receipt, and submission-failure behavior remain usable.
- **AC10:** No UI-layer accounting calculation or immutable-ledger mutation is introduced.

## Traceability

| Acceptance criterion | Tasks | Verification |
| --- | --- | --- |
| AC1-AC4 | [001](tasks/001-define-type-switch-state.md), [002](tasks/002-add-transaction-type-selector.md) | Focused selector/type tests and live tap/swipe walkthrough |
| AC5-AC6 | [001](tasks/001-define-type-switch-state.md), [003](tasks/003-consolidate-entry-layout.md), [005](tasks/005-add-focused-mobile-tests.md) | State-reset and validation tests |
| AC7-AC8 | [004](tasks/004-improve-review-confirmation.md), [005](tasks/005-add-focused-mobile-tests.md) | Review/retry/duplicate-submit tests |
| AC9 | [003](tasks/003-consolidate-entry-layout.md), [004](tasks/004-improve-review-confirmation.md), [006](tasks/006-verify-transaction-entry-flow.md) | Mobile suite and live failure/cancel/receipt walkthrough |
| AC10 | [006](tasks/006-verify-transaction-entry-flow.md) | `pnpm test:accounting`, typecheck, lint, code review |
