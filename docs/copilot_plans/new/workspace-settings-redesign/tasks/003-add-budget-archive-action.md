# 003 - Add budget archive action

**Status:** pending

Plan: [Workspace settings redesign](../plan.md)

## Prerequisites

None. This task has no prerequisites and can run in parallel with 001 and 002.

## Goal

Add an archive action to the budget editor in edit mode.

## Scope

- [BudgetEditorScreen.tsx](../../../../../apps/mobile/src/screens/BudgetEditorScreen.tsx) only.
- Call `repository.archiveBudget`, the same method the current Workspace screen uses.

## Behavior

- Show "Archive budget" in edit mode. It is disabled with the reason "Save or discard your changes first." while the draft is dirty or saving.
- Confirmation dialog text includes: "Archive hides this budget from new entries and lists. Existing transactions and reports are kept."
- Use destructive styling for the confirm button.
- Errors show an alert with the repository message.
- Do not add a posting-based block ([repository.ts](../../../../../packages/database/src/repository.ts), around line 801).

## Verification

- Add tests in [BudgetEditorScreen.test.tsx](../../../../../apps/mobile/src/screens/BudgetEditorScreen.test.tsx) for: disabled while dirty or saving, confirmation shown, confirm calls `archiveBudget`, cancel does nothing.
- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`

## Completion criteria

- AC-2 is met for budgets.
- Tests and checks pass.
