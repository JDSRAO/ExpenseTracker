# Category Search, Compact Rows, and Dedicated Editor

**Status:** completed

## Goal

Make the Manage categories screen usable with a large category list by adding
searchable and filterable discovery, compacting category rows, moving secondary
actions into an accessible ellipsis sheet, and moving create/edit into a
dedicated editor screen.

## User value

- Users can find a category quickly by its name, parent name, or subcategory
  path.
- Long seeded category lists require far less scrolling.
- Editing and destructive actions are clear, deliberate, and recoverable.
- Categories remain historical, ledger-safe records: no posted history changes.

## Scope

- Pin a search field above the scrolling list, matching category name, parent
  name, and full category path.
- Make search trimmed, case-insensitive, multi-term, and combinable with the
  income/expense filter.
- Keep archived categories searchable and restorable.
- Move the income/expense filter from an inline dropdown into the search
  field's trailing filter icon, opening an immediate-apply sheet.
- Compact rows: name, one context line including parent subcategory count, and
  a separate ellipsis; remove the color dot, `Icon: ...` text, and inline action
  buttons.
- Active/inactive row tap opens a dedicated edit screen. Archived rows are not
  tappable.
- Add category opens the same editor screen in create mode.
- Ellipsis opens an Archive/Restore sheet with blocker reason, confirmation,
  busy state, inline error and Retry, and a success toast.
- Remove Category color from the editor and validation/create payloads while
  preserving existing stored color values.
- Keep Category icon editable in the editor.
- Update tests, navigation contracts, accessibility labels, and copy.

## Explicit exclusions

- No schema migration, data cleanup, or backfill for stored `color`/`icon`.
- No category icon rendering in list rows.
- No changes to ledger, postings, reports, budgets, goals, imports, exports,
  backups, or accounting rules.
- No `docs/roadmap.md` status changes.
- No replacement of existing toast, modal, or repository patterns.
- No new dependencies.

## Decisions locked in

- Search matching: normalized trimmed lowercase; every whitespace-separated
  term must appear in the category name or full category path; blank or
  whitespace-only query means hierarchy mode.
- Empty search shows the hierarchical layout with parent/child indentation.
- Active search shows flat results with no indentation and a full path subtitle
  for subcategories; archived matches remain last.
- Hierarchy, counts, roles, and archive-block calculations always use the full
  category set.
- Search and filter are hidden during loading, error, and no-category states;
  `Add category` remains available.
- Filter sheet choices are `All categories`, `Income`, and `Expense`; selection
  applies immediately and closes the sheet; back/backdrop closes without
  changing anything.
- Compact row has no color dot, no category icon text, and no inline action
  buttons; the ellipsis is a separate 44x44 accessible control.
- Row context line: hierarchy mode shows role/parent, live subcategory count
  for parents, type, and state; search mode shows full path, type, and state.
- Active and inactive rows open Edit on tap; archived rows are static.
- Ellipsis sheet offers Archive only for non-archived rows and Restore only for
  archived rows; blocked Archive is disabled with the existing explanation
  inside the sheet.
- The sheet keeps the confirmed write in-sheet: busy state, then inline error
  plus Retry on failure or close plus toast on success. Retry does not re-show
  confirmation. Backdrop, back, or Cancel performs no write.
- New stack route is `CategoryEditor: { categoryId?: string }`; no inline form
  remains on the categories list.
- Editor fields: name, type (create only), placement, parent, icon, activity.
  No color field.
- Existing stored color is preserved on update; new categories have no color;
  icon remains editable and stored-only.
- Shared toast reports category created, updated, archived, and restored; the
  top-of-list success message is removed.

## Assumptions and open questions

No blocking product question remains.

- The `Add category` button stays in scrolling content below the pinned search
  and is not converted to a FAB.
- Category icon remains stored-only because category icon rendering is deferred.
- No schema, ADR, or accounting documentation change is expected. If
  implementation alters stored records or accounting behavior, stop and update
  the plan and relevant documentation before proceeding.

## Current behavior (verified)

- `apps/mobile/src/screens/CategoriesScreen.tsx`: one `ScrollView` contains the
  header, inline create/edit form, `Show categories` dropdown, and full cards
  with color dot, icon text, and Edit/Archive/Restore buttons.
- `apps/mobile/src/data/categories.ts`: owns `buildCategoryRows`,
  `eligibleParentOptions`, `archiveBlockReason`, `validateCategoryDetails`, and
  `CATEGORY_COLOR_OPTIONS`; color is currently part of drafts and validation.
- `apps/mobile/src/data/sqliteRepository.ts`: `updateCategory` currently writes
  `color: input.color` unconditionally, so removing color input would clear
  stored color unless preservation is added.
- `apps/mobile/src/data/types.ts`: `UpdateCategoryInput` currently requires
  `color` and `icon`.
- `apps/mobile/src/navigation/types.ts` and `apps/mobile/src/App.tsx`:
  `Categories: undefined` exists; no `CategoryEditor` route exists.
- `apps/mobile/src/screens/TransactionsScreen.tsx`: established pinned search,
  trailing clear/filter icon, and filter modal patterns.
- `apps/mobile/src/components/AccountActionsSheet.tsx`: established modal
  focus, backdrop, and accessibility pattern.
- `apps/mobile/src/screens/BudgetEditorScreen.tsx`: established
  `showToast` followed by `navigation.goBack()` pattern.
- Existing tests: `apps/mobile/src/data/categories.test.ts`,
  `apps/mobile/src/data/sqliteRepository.test.ts`, and
  `apps/mobile/src/screens/CategoriesScreen.test.tsx` encode current
  form/card behavior and need updates.
- Verified commands: `pnpm --filter @expense/mobile test`,
  `pnpm --filter @expense/mobile typecheck`,
  `pnpm --filter @expense/mobile lint`, `pnpm typecheck`, `pnpm lint`.

## Architecture and ownership

- `apps/mobile/src/data/categories.ts`: pure search helper, draft and validation
  updates, removal of color options and validation.
- `apps/mobile/src/data/types.ts` and `apps/mobile/src/data/sqliteRepository.ts`:
  category input contracts and preservation of stored color on update.
- New `apps/mobile/src/screens/CategoryEditorScreen.tsx`: create/edit lifecycle.
- New `apps/mobile/src/components/CategoryActionsSheet.tsx`: ellipsis action
  sheet.
- `apps/mobile/src/screens/CategoriesScreen.tsx`: reworked list, pinned search
  and filter, compact rows, editor navigation, and action sheet integration.
- `apps/mobile/src/navigation/types.ts` and `apps/mobile/src/App.tsx`:
  `CategoryEditor` stack route.
- Shared UI primitives from `@expense/ui` and `@expo/vector-icons` remain the
  UI foundation.
- No changes to `packages/domain`, `packages/ledger`, `packages/database`,
  reporting, sync, import/export, or backup schema.

## UX flow and states

### Categories list

- **Loading:** header and spinner; search/filter hidden; `Add category`
  available.
- **Load error:** existing recovery and Retry state; search/filter hidden.
- **No categories:** existing `No categories` empty state; Add category
  available.
- **Normal:** pinned `WorkspaceHeader` and search field; scrolling content
  contains description, `Add category`, and rows.
- **Search:** live filtering as text changes; trailing clear button appears
  only while text exists and retains focus when clearing; trailing filter icon
  always present with active selection state and accessible label.
- **Search with no matches:** `No matching categories` with `Clear search` and,
  when the type filter is active, `Show all categories`.
- **Empty query:** hierarchy preserved with indentation and live subcategory
  counts.
- **Active query:** flat path-subtitled results; archived matches last and
  labelled `Archived`.
- **Row interaction:** active/inactive row tap navigates to `CategoryEditor`
  with `categoryId`; archived row is static; ellipsis opens the action sheet.
- **Return from editor:** search, filter, and scroll state preserved; list
  refreshes; shared toast confirms save.

### Filter sheet

- Lightweight modal sheet titled `Filter categories`.
- Choices use existing `Choice` component: `All categories`, `Income`,
  `Expense`.
- Selecting a choice applies immediately and closes the sheet; backdrop or back
  closes without changing the filter.
- Accessible heading and filter icon label announce the current selection.

### Action sheet

- Archived row offers Restore only; active/inactive row offers Archive only.
- Blocked Archive is disabled with `archiveBlockReason` computed from full
  category data and explained inside the sheet.
- Archive and Restore keep existing named confirmation dialogs.
- Confirmed write keeps the sheet open with a busy state. Failure shows an
  inline alert and Retry inside the sheet; Retry retries the same confirmed
  operation without re-confirming. Success closes the sheet and shows a toast.
- Backdrop, back, or Cancel closes without writing.

### Category editor

- **Create mode:** defaults from existing `emptyDraft()` without color
  (Expense, standalone, default icon, active); category type selectable.
- **Edit mode:** loads the category and parent choices from the repository;
  type is read-only; missing or archived category shows recovery and blocks
  save.
- **Fields:** Category name, Category type (create only), Category placement,
  Parent category when subcategory, Category icon, Category activity.
- **Parent rules:** reuse `eligibleParentOptions`; hide placement and parent
  fields with the existing explanation when live children exist; keep the
  `Move <name>?` confirmation for reparenting.
- **Validation:** inline field and form errors, draft retained on failure, and
  a busy guard against duplicate saves.
- **Navigation:** `usePreventRemove` discard guard for dirty drafts; save shows
  toast and returns to the list.

## Ordered tasks

1. [001 - Category data, search, and color contract](tasks/001-category-data-search-and-color-contract.md).
   No prerequisites. Adds pure search behavior and fixes the color/input
   contract; other tasks rely on these helpers and contracts.
2. [002 - Dedicated category editor screen](tasks/002-category-editor-screen.md).
   Depends on 001 for validation, drafts, and the update payload contract.
3. [003 - Category actions sheet](tasks/003-category-actions-sheet.md).
   No prerequisites; can run in parallel with 001 and 002. Creates the sheet
   component and its tests.
4. [004 - Categories list redesign](tasks/004-categories-list-redesign.md).
   Depends on 001 for search/filter behavior, 002 for editor navigation, and
   003 for the action sheet integration.
5. [005 - Verify and archive plan](tasks/005-verify-and-archive-plan.md).
   Depends on 001 through 004; completion gate for all verification and archive
   filing.

Safe parallel groups: `{001, 003}` can begin together. `002` follows `001`.
`004` follows `001`, `002`, and `003`. `005` is last.

## Risks and failure/recovery

- **Stored color loss on update:** the adapter contract must preserve
  `current.color` when no color is supplied, proven by a focused repository
  test.
- **Search breaking hierarchy or blockers:** the helper must compute roles,
  counts, and blockers from the full category set; tests must prove results and
  blockers remain correct while search/filter is active.
- **Pinned-list restructure:** may break existing `ScrollView`-based test
  assumptions; update tests while preserving accessible reading order and
  keyboard handling.
- **Sheet failure recovery:** failures stay in the sheet with a safe Retry; no
  silent dismissal or lost context.
- **Existing test contracts:** many tests select cards by accessibility labels
  and press inline buttons; rewrite deliberately with the UI changes.
- **No accounting surface:** work is limited to mobile UI and mobile data
  adapter/helpers; full mobile tests, typecheck, and lint are required.

## Accessibility

- Search field, clear control, and filter icon have explicit accessible labels;
  the filter label announces the active selection.
- The ellipsis is a separate 44x44 control labelled with the category name;
  row edit target is separate from ellipsis.
- Filter sheet and action sheet use modal focus behavior and accessible
  headings consistent with existing sheets.
- Status is communicated with text, not color; long names wrap without
  truncation; dynamic text does not clip row content.

## Acceptance criteria and traceability

| ID | Criterion | Tasks | Verification |
| --- | --- | --- | --- |
| AC1 | Search matches name, parent name, and full path, case-insensitively and multi-term; blank query restores hierarchy. | [001](tasks/001-category-data-search-and-color-contract.md), [004](tasks/004-categories-list-redesign.md) | `pnpm --filter @expense/mobile test -- src/data/categories.test.ts src/screens/CategoriesScreen.test.tsx` |
| AC2 | Active search shows flat path-subtitled results with archived last; hierarchy, counts, and archive blockers still use full category data. | [001](tasks/001-category-data-search-and-color-contract.md), [004](tasks/004-categories-list-redesign.md) | `pnpm --filter @expense/mobile test -- src/data/categories.test.ts src/screens/CategoriesScreen.test.tsx` |
| AC3 | Filter icon opens immediate-apply sheet; active filter is announced and combines with search; dismissal does not change filter. | [004](tasks/004-categories-list-redesign.md) | `pnpm --filter @expense/mobile test -- src/screens/CategoriesScreen.test.tsx` |
| AC4 | Search/filter are pinned; loading, error, no-category, no-match, and filter-empty states have correct recovery actions. | [004](tasks/004-categories-list-redesign.md) | `pnpm --filter @expense/mobile test -- src/screens/CategoriesScreen.test.tsx` |
| AC5 | Rows are compact with no color dot, no category icon line, no inline action buttons; ellipsis is accessible and independent of the row edit target. | [004](tasks/004-categories-list-redesign.md) | `pnpm --filter @expense/mobile test -- src/screens/CategoriesScreen.test.tsx` |
| AC6 | Active/inactive rows open Edit via the new route; archived rows are static; Add category opens create mode; route is registered. | [002](tasks/002-category-editor-screen.md), [004](tasks/004-categories-list-redesign.md) | `pnpm --filter @expense/mobile test -- src/screens/CategoryEditorScreen.test.tsx src/App.navigation.test.tsx src/screens/CategoriesScreen.test.tsx` |
| AC7 | Action sheet offers Archive/Restore appropriately, explains blockers, handles confirm/busy/error/retry/success, and shows toast on success. | [003](tasks/003-category-actions-sheet.md), [004](tasks/004-categories-list-redesign.md) | `pnpm --filter @expense/mobile test -- src/components/CategoryActionsSheet.test.tsx src/screens/CategoriesScreen.test.tsx` |
| AC8 | Editor supports create/edit, load/error states, parent rules, reparent confirmation, type lock, icon/activity, no color, validation, and discard guard. | [001](tasks/001-category-data-search-and-color-contract.md), [002](tasks/002-category-editor-screen.md) | `pnpm --filter @expense/mobile test -- src/screens/CategoryEditorScreen.test.tsx src/data/categories.test.ts` |
| AC9 | Existing stored color is preserved on update; new categories have no color; no schema/migration changes. | [001](tasks/001-category-data-search-and-color-contract.md), [002](tasks/002-category-editor-screen.md) | `pnpm --filter @expense/mobile test -- src/data/sqliteRepository.test.ts src/screens/CategoryEditorScreen.test.tsx` |
| AC10 | All final verification passes and the plan folder is archived under `completed/`. | [005](tasks/005-verify-and-archive-plan.md) | Commands and audit in Task 005 |
