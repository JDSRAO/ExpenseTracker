# P0-007: Goals screen copy

**Status:** pending

**Plan:** [Full plain-language pass](../plan.md)

## Goal and scope

Replace goal-related technical terms with plain language across goals-related screens.

## File references and current copy

| Screen | Line(s) | Current copy | Plain copy |
|---|---|---|---|
| GoalsScreen.tsx | ~22 | "Savings goal allocation" | "Savings goal" |
| GoalsScreen.tsx | ~55 | "Debt goal progress" | "Debt goal progress" (keep, already plain) |
| GoalsScreen.tsx | ~88 | "Allocation increase" | "Add funding" |
| GoalEditorScreen.tsx | ~22 | "Allocation increase amount" | "Funding amount" |
| GoalDetailScreen.tsx | ~44 | "Goal progress percentage" | "Goal progress" |

## Outcomes and invariants

- No savings or debt goal logic or allocation calculations are changed.
- Goal funding and progress derivations remain exactly the same.
- Only the copy describing goals changes.

## Verification and docs

- Run `pnpm --filter @expense/mobile test -- --grep "GoalsScreen"` — all tests pass.
- Run `pnpm --filter @expense/mobile test -- --grep "GoalEditorScreen"` — all tests pass.
- Run `pnpm --filter @expense/mobile test -- --grep "GoalDetailScreen"` — all tests pass.
- Run `pnpm typecheck` and `pnpm lint` — no new errors.
- Visually confirm on the running app that goal copy uses plain language.

## Completion criteria

- All goals screen copy replacements are in place.
- No test failures introduced by the copy changes.
- Plan task marked `done`.