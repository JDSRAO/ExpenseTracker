# 004 - Redesign the Reports screen

**Status:** pending

## Plan and prerequisites

- [Back to plan](../plan.md)
- Prerequisites: [001 - Define period-aware Overview and shared layout contracts](001-period-layout-contracts.md)

## Goal

Reduce the density of [ReportsScreen](../../../../../apps/mobile/src/screens/ReportsScreen.tsx) by
leading with quick report categories and moving advanced filters into an explicit sheet.

## Scope

- Add quick report categories for:
  - Cash flow
  - Category spending
  - Account balances
  - Card outstanding
  - Net worth
  - Monthly comparison
- Keep other existing report kinds under a “More reports” section.
- Default to the current month and all matching accounts/categories/payment modes.
- Show selected report name and active filter summary prominently.
- Add Apply and Cancel behavior for staged report filters.
- Keep date, accounts, categories, payment modes, and refund policy behind the filter action.
- Preserve existing report result cards, highlights, rows, export actions, and empty states.
- Preserve XLSX/PDF platform restrictions and export cancellation/recovery behavior.

## UX requirements

- Selecting a quick report must not require a separate Apply step.
- Changing filters must not silently apply until Apply is pressed.
- Invalid custom date ranges block Apply and show inline validation.
- Filter selections remain identifiable after the sheet closes.
- Restore existing loading, retry, export progress, cancellation, and share-failure feedback.

## Tests

Update and extend [ReportsScreen.test.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.test.tsx):

```bash
pnpm --filter @expense/mobile test
```

Required cases:

- Default quick-report and current-month presentation.
- Quick report selection.
- Filter draft Apply and Cancel behavior.
- Invalid custom range blocking.
- Existing report summary and export behavior remains intact.
- Empty and unavailable report states.

## Completion criteria

- Reports are organized by quick categories rather than simultaneous full option lists.
- Existing report parameters and export envelopes remain unchanged.
- Custom ranges use validated inclusive local dates.
- Focused report tests pass.

## Verification

```bash
pnpm --filter @expense/mobile test
pnpm typecheck
pnpm lint
```
