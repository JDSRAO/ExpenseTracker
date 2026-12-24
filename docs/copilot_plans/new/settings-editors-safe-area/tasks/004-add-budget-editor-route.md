**Status:** pending

# 004 - Add Budget Editor Route

[Back to plan](../plan.md)

## Dependencies

- [001 - Establish safe-area shell](001-establish-safe-area-shell.md)
- [002 - Categorize Settings and add About](002-categorize-settings-and-add-about.md)

## Goal

Move budget create/edit from the inline card to a dedicated typed stack route without changing
budget accounting or period behavior.

## Prerequisites

Task 001 and task 002 establish navigation and shared layout conventions.

## Files and packages to inspect

- [BudgetsScreen.tsx](../../../../../apps/mobile/src/screens/BudgetsScreen.tsx)
- Existing budget screen tests and repository budget adapters
- [navigation/types.ts](../../../../../apps/mobile/src/navigation/types.ts)
- [App.tsx](../../../../../apps/mobile/src/App.tsx)
- `@expense/database`, `@expense/domain`, and `@expense/validation` budget contracts

## Outcomes

- Add `BudgetEditor: { budgetId?: string }` to the root-stack route list.
- Move budget create/edit fields out of `BudgetsScreen` into `BudgetEditorScreen`.
- Reuse existing exact-minor-unit parsing and budget repository create/update methods.
- Preserve period, custom dates, rollover, warning threshold, scope, and refund-attribution values.
- Keep archive actions in the budget list.
- Add the same accessible unsaved-change confirmation used by account editing.
- Disable Save while pending and preserve values on repository failure.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`
- `pnpm test:accounting`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- Budget create/edit uses a dedicated route and the existing repository contract.
- No UI floating-point or minor-unit arithmetic is introduced.
- Period, rollover, warning, scope, and refund-attribution behavior remain unchanged.
- Unsaved-change behavior is covered by focused tests.
