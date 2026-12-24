# 006 - Verify transaction-entry flow

**Status:** pending

[Back to plan](../plan.md)

## Prerequisites

- [005 - Add focused mobile tests](005-add-focused-mobile-tests.md)

## Goal

Verify correctness, accessibility, responsiveness, and accounting boundaries for the complete
single-screen entry flow.

## Verification

Run:

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test:accounting`

## Device and accessibility checks

Walk through on supported Expo targets:

- Expense, Income, Transfer tap and swipe switching.
- Card purchase and repayment through More.
- Narrow screen and large-text rendering.
- Date and dropdown pickers with keyboard open.
- TalkBack/VoiceOver type selection and selected-state announcements.
- Hidden-field validation and first-error scroll.
- Cancel/discard, submission failure, retry, and success.
- Receipt selection and repeat-draft handoff.

## Completion criteria

- All required commands pass.
- No UI-layer accounting calculation or posted-entry mutation is introduced.
- Primary controls remain reachable at 48dp targets and with text scaling.
- The five types and recovery states are usable by device and assistive-technology checks.
