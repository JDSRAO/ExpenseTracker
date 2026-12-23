**Status:** pending

# 003 - Simplify Filter Sheet

[Back to plan](../plan.md)

## Dependencies

- [001 - Define report hierarchy](001-define-report-hierarchy.md)

## Goal

Consolidate report filters into one native modal flow with draft and applied states.

## Files and packages to inspect

- [ReportsScreen.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.tsx)
- [ReportsScreen.test.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.test.tsx)

## Outcomes

- Keep date, accounts, categories, payment modes, and refund reporting in the sheet.
- Preserve custom-range validation and Apply filters behavior.
- Cancel discards draft changes and preserves applied filters.
- Summarize active filters outside the sheet.
- Keep large account/category lists scrollable and grouped.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- All existing filters remain available.
- Invalid custom ranges cannot apply.
- Applied filter summary updates only after Apply filters.
