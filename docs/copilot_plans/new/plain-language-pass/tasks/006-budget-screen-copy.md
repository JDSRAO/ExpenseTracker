# P0-006: Budget screen copy

**Status:** pending

**Plan:** [Full plain-language pass](../plan.md)

## Goal and scope

Replace financial jargon on budget-related screens with plain language.

## File references and current copy

| Screen | Line(s) | Current copy | Plain copy |
|---|---|---|---|
| BudgetsScreen.tsx | ~33 | "Budget limit exceeded" | "You're close to your budget limit" |
| BudgetsScreen.tsx | ~77 | "Available credit: $x" | "You have $x left this period" |
| BudgetsScreen.tsx | ~110 | "Over budget by $y" | "This period's spending exceeds your budget by $y" |
| BudgetEditorScreen.tsx | ~15 | "Budget allocation %" | "Budget percentage" |
| BudgetsScreen.tsx | ~55 | "Roll over unused" | "Carry over unused" |

## Outcomes and invariants

- No budget calculation logic or balance derivations are changed.
- Budget amounts, percentages, and rules remain exactly the same.
- Only the copy describing budget status changes.

## Verification and docs

- Run `pnpm --filter @expense/mobile test -- --grep "BudgetsScreen"` — all tests pass.
- Run `pnpm --filter @expense/mobile test -- --grep "BudgetEditorScreen"` — all tests pass.
- Run `pnpm typecheck` and `pnpm lint` — no new errors.
- Visually confirm on the running app that budget status copy uses plain language.

## Completion criteria

- All budget screen copy replacements are in place.
- No test failures introduced by the copy changes.
- Plan task marked `done`.