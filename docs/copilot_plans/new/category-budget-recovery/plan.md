# Category Restore and Budget Edit

**Status:** planned

## Goal

Let users restore archived categories and archived budgets, and edit existing budgets from the Budgets screen.

## User value

- Users who archived a category by mistake can bring it back.
- Users can correct a budget's name, amount, or spending limit without deleting and recreating it.

## Scope

- Restore an archived category to active from the Categories screen.
- Restore an archived budget to active from the Budgets screen.
- Add an Edit button to each budget card on the Budgets screen, opening the existing `BudgetEditorScreen` in edit mode.

## Exclusions

- No spending note field in budget edit. It does not exist in the app.
- No change to the posted ledger or journals.
- No new schema migration is expected. Task 001 must confirm this.
- No change to how budgets are created.

## Decisions

- Restored categories become active.
- Budget edit is opened from an Edit button on each budget card.
- Budget edit locks workspace, category, period type, and created date.
- Restoring a category is blocked with a reason if its parent is archived or its name conflicts with an active category.
- Restoring a budget is blocked with a reason if its name conflicts with an active budget. Name matching is case-insensitive and trimmed, as in `assertUniqueBudgetName`.

## Current behavior (verified)

- [CategoriesScreen.tsx](../../../../apps/mobile/src/screens/CategoriesScreen.tsx): archived cards show only a caption. There is no restore action.
- [sqliteRepository.ts](../../../../apps/mobile/src/data/sqliteRepository.ts): `updateCategory` throws for archived categories. `archiveCategory` sets `active: false`.
- [repository.ts](../../../../packages/database/src/repository.ts): `updateCategory` writes `archived_at` to the linked account. `assertUniqueBudgetName` checks active budgets only. `updateBudget` rejects changes to workspace, category, periodType, and createdAt. `listBudgets` excludes archived budgets unless `includeArchived` is true.
- [categoryHierarchy.ts](../../../../packages/domain/src/categoryHierarchy.ts): `PARENT_ARCHIVED` at line 76.
- [BudgetsScreen.tsx](../../../../apps/mobile/src/screens/BudgetsScreen.tsx): budget cards have no edit action.
- [BudgetEditorScreen.tsx](../../../../apps/mobile/src/screens/BudgetEditorScreen.tsx): already supports edit mode through `budgetId`.

## Architecture and ownership

- Domain rules: `packages/domain`.
- Persistence and restore logic: `packages/database` and `apps/mobile/src/data/sqliteRepository.ts`.
- UI: `CategoriesScreen.tsx`, `BudgetsScreen.tsx`.
- Money stays in integer minor units. No UI code calculates budget totals.

## UX flow and states

- **Category restore:** Archived section, Restore action, then confirmation. Success moves the category to active. Failure shows the reason and keeps it archived.
- **Budget restore:** Archived budgets section, Restore action, then confirmation. Blocked restore shows the name conflict and what to do next.
- **Budget edit:** Edit button on each card, then `BudgetEditorScreen` with locked fields shown as read-only and a disabled reason. Save returns to Budgets with the updated card.
- Loading, empty, error, and success states must be covered for each flow.

## Risks

- Name checks can race if two devices restore at once. Single-device use is the current assumption.
- Restoring a category must update the linked account atomically with the category.
- The Archived budgets section placement on `BudgetsScreen` is unverified. Task 004 confirms it.

## Accessibility

- Restore and Edit actions have labels that name the item, for example "Restore category Groceries".
- Blocked-restore reasons are announced, not shown only by colour.

## Tasks

1. [001 - Category restore logic](tasks/001-category-restore-logic.md). No prerequisites.
2. [002 - Category restore UI](tasks/002-category-restore-ui.md). Depends on 001 because the UI calls the restore logic.
3. [003 - Budget restore logic](tasks/003-budget-restore-logic.md). No prerequisites; independent of category work.
4. [004 - Budget restore UI](tasks/004-budget-restore-ui.md). Depends on 003.
5. [005 - Budget edit entry point](tasks/005-budget-edit-entry-point.md). Depends on 004 because both edit `BudgetsScreen.tsx`.
6. [006 - Verify and archive plan](tasks/006-verify-and-archive-plan.md). Depends on 001 through 005.

## Acceptance criteria and traceability

| ID | Criterion | Tasks | Verification |
| --- | --- | --- | --- |
| AC1 | An archived category can be restored to active. | [001](tasks/001-category-restore-logic.md), [002](tasks/002-category-restore-ui.md) | Database and mobile tests |
| AC2 | Restoring a category whose parent is archived is blocked with a reason. | [001](tasks/001-category-restore-logic.md), [002](tasks/002-category-restore-ui.md) | Domain and database tests |
| AC3 | Restoring a category whose name conflicts with an active category is blocked with a reason. | [001](tasks/001-category-restore-logic.md), [002](tasks/002-category-restore-ui.md) | Database and mobile tests |
| AC4 | Category restore updates the linked account atomically. | [001](tasks/001-category-restore-logic.md) | Database test with a forced failure |
| AC5 | An archived budget can be restored to active. | [003](tasks/003-budget-restore-logic.md), [004](tasks/004-budget-restore-ui.md) | Database and mobile tests |
| AC6 | Restoring a budget whose name conflicts with an active budget is blocked with a reason. | [003](tasks/003-budget-restore-logic.md), [004](tasks/004-budget-restore-ui.md) | Database and mobile tests |
| AC7 | Each budget card has an Edit button that opens edit mode. | [005](tasks/005-budget-edit-entry-point.md) | Mobile test |
| AC8 | Workspace, category, period type, and created date are locked in edit mode with a disabled reason. | [005](tasks/005-budget-edit-entry-point.md) | Mobile test |
| AC9 | Restore and Edit actions have accessible labels and blocked reasons are announced. | [002](tasks/002-category-restore-ui.md), [004](tasks/004-budget-restore-ui.md), [005](tasks/005-budget-edit-entry-point.md) | Mobile test |
| AC10 | Typecheck, lint, and affected package tests pass, and the plan is archived. | [006](tasks/006-verify-and-archive-plan.md) | Commands listed in task 006 |
