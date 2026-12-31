# Category Restore and Budget Edit

**Status:** in_progress

## Goal

Let users restore archived categories and archived budgets, complete category and budget restore validation, and lock immutable fields while editing budgets.

## User value

- Users who archived a category by mistake can bring it back.
- Users can correct a budget's name, amount, or spending limit without deleting and recreating it.

## Scope

- Restore an archived category to active from the Categories screen.
- Restore an archived budget to active from the Budgets screen.
- Complete immutable-field presentation for existing budget edit mode.

## Exclusions

- No spending note field in budget edit. It does not exist in the app.
- No change to the posted ledger or journals.
- No new schema migration is expected.
- No change to how budgets are created.

## Decisions

- Restored categories become active.
- Budget edit is opened from an Edit button on each budget card.
- Budget edit shows workspace, category, period type, and created date as read-only.
- Restoring a category is blocked with a reason if its parent is archived or its name conflicts with an active category.
- Restoring a budget is blocked with a reason if its name conflicts with an active budget. Name matching is case-insensitive and trimmed, as in `assertUniqueBudgetName`.
- Category name uniqueness is checked within the same workspace across active categories, regardless of category type. This matches the plan's existing active-category conflict rule and avoids introducing type-specific naming rules not present in the domain model.
- Existing category and budget restore operations are retained; the plan does not replace or reimplement them.

## Current behavior (verified)

- [CategoriesScreen.tsx](../../../../apps/mobile/src/screens/CategoriesScreen.tsx): archived cards already have a confirmed Restore action.
- [sqliteRepository.ts](../../../../apps/mobile/src/data/sqliteRepository.ts): `unarchiveCategory` exists and `updateCategory` is linked to the category account.
- [repository.ts](../../../../packages/database/src/repository.ts): `unarchiveCategory` clears category and linked-account archival state atomically, archived-parent validation runs through `updateCategory`, `assertUniqueBudgetName` checks active budgets only, `updateBudget` rejects changes to workspace, category, periodType, and createdAt, and `listBudgets` supports `includeArchived`.
- [categoryHierarchy.ts](../../../../packages/domain/src/categoryHierarchy.ts): `PARENT_ARCHIVED` at line 76.
- [BudgetsScreen.tsx](../../../../apps/mobile/src/screens/BudgetsScreen.tsx): active budget cards already have an Edit button.
- [BudgetEditorScreen.tsx](../../../../apps/mobile/src/screens/BudgetEditorScreen.tsx): edit mode loads through `budgetId`; the scope is read-only, but period type is still interactive and created/workspace identity are not fully presented.
- No budget restore operation or archived-budget mobile read model exists yet.

## Architecture and ownership

- Domain rules: `packages/domain`.
- Persistence and restore logic: `packages/database` and `apps/mobile/src/data/sqliteRepository.ts`.
- UI: `CategoriesScreen.tsx`, `BudgetsScreen.tsx`.
- Money stays in integer minor units. No UI code calculates budget totals.

## UX flow and states

- **Category restore:** Archived section, Restore action, then confirmation. Success moves the category to active. Failure shows the reason and keeps it archived.
- **Budget restore:** Active and archived budget lists are loaded explicitly. The Archived budgets section has a Restore action, confirmation, success, and conflict/failure states.
- **Budget edit:** Edit button on each active card, then `BudgetEditorScreen` with workspace, category, period type, and created date read-only with a reason. Save returns to Budgets with the updated card.
- Loading, empty, error, and success states must be covered for each flow.

## Risks

- Name checks can race if two devices restore at once. Single-device use is the current assumption.
- Restoring a category must update the linked account atomically with the category.
- Restoring a budget must preserve every immutable and mutable field except active state, archived state, update timestamp, and sync metadata.
- Category name conflict validation will need an in-memory active-category check because no indexed normalized category name exists.
- The Archived budgets section is placed below active budget cards and above the FAB content; Task 004 confirms the final layout.

## Accessibility

- Restore and Edit actions have labels that name the item, for example "Restore category Groceries".
- Blocked-restore reasons are announced, not shown only by colour.

## Tasks

1. [001 - Category restore validation](tasks/001-category-restore-logic.md). No prerequisites. Complements existing category restore logic.
2. [002 - Category restore UI verification](tasks/002-category-restore-ui.md). Depends on 001 for repository conflict reasons; existing restore UI behavior can be verified independently.
3. [003 - Budget restore logic](tasks/003-budget-restore-logic.md). No prerequisites; independent of category work.
4. [004 - Budget restore UI](tasks/004-budget-restore-ui.md). Depends on 003 because the UI calls the restore operation and archived budget read model.
5. [005 - Immutable budget edit fields](tasks/005-budget-edit-entry-point.md). Independent of budget restore UI and does not require Task 004.
6. [006 - Verify and archive plan](tasks/006-verify-and-archive-plan.md). Depends on 001 through 005.

## Acceptance criteria and traceability

| ID | Criterion | Tasks | Verification |
| --- | --- | --- | --- |
| AC1 | An archived category can be restored to active. | [001](tasks/001-category-restore-logic.md), [002](tasks/002-category-restore-ui.md) | Existing database and mobile restore tests plus focused regressions |
| AC2 | Restoring a category whose parent is archived is blocked with a reason. | [001](tasks/001-category-restore-logic.md), [002](tasks/002-category-restore-ui.md) | Domain and database tests |
| AC3 | Restoring a category whose name conflicts with an active category is blocked with a reason. | [001](tasks/001-category-restore-logic.md), [002](tasks/002-category-restore-ui.md) | Database and mobile tests |
| AC4 | Category restore updates the linked account atomically. | [001](tasks/001-category-restore-logic.md) | Existing atomic category update implementation and database forced-failure regression |
| AC5 | An archived budget can be restored to active. | [003](tasks/003-budget-restore-logic.md), [004](tasks/004-budget-restore-ui.md) | Database and mobile tests |
| AC6 | Restoring a budget whose name conflicts with an active budget is blocked with a reason. | [003](tasks/003-budget-restore-logic.md), [004](tasks/004-budget-restore-ui.md) | Database and mobile tests |
| AC7 | Each active budget card has an Edit button that opens edit mode. | [005](tasks/005-budget-edit-entry-point.md) | Existing mobile entry-point behavior plus regression test |
| AC8 | Workspace, category, period type, and created date are shown read-only in edit mode with a disabled reason. | [005](tasks/005-budget-edit-entry-point.md) | Mobile test |
| AC9 | Restore and Edit actions have accessible labels and blocked reasons are announced. | [002](tasks/002-category-restore-ui.md), [004](tasks/004-budget-restore-ui.md), [005](tasks/005-budget-edit-entry-point.md) | Mobile test |
| AC10 | Typecheck, lint, and affected package tests pass, and the plan is archived. | [006](tasks/006-verify-and-archive-plan.md) | Commands listed in task 006 |
