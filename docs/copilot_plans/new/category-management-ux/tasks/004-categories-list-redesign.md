# 004 - Categories list redesign

**Status:** pending

Plan: [category-management-ux](../plan.md)

## Prerequisites

- [001 - Category data, search, and color contract](001-category-data-search-and-color-contract.md)
- [002 - Dedicated category editor screen](002-category-editor-screen.md)
- [003 - Category actions sheet](003-category-actions-sheet.md)

## Goal

Rework the Manage categories screen into a searchable, filterable, compact list
that navigates to the dedicated editor and uses the category action sheet.

## Scope

- Restructure `apps/mobile/src/screens/CategoriesScreen.tsx` so
  `WorkspaceHeader` and the search field are pinned above the scrolling list.
- Use a scrollable list (e.g. `FlatList` with header/empty components) so large
  category lists and search results scroll beneath pinned controls.
- Search field uses the Transactions pattern:
  - label `Search categories or parents`;
  - placeholder `Search categories`;
  - `returnKeyType="search"`;
  - clear button only while text exists, retaining focus on clear;
  - trailing filter icon always visible with active state and accessible label.
- Remove the `Show categories` dropdown and add a lightweight immediate-apply
  filter sheet (`All categories` / `Income` / `Expense`) using `Choice`; select
  applies and closes; backdrop/back closes without change.
- Combine search and type filter; use the Task 001 search helper on full
  category data.
- Render compact rows:
  - name plus one context line;
  - hierarchy mode: parent/role, live subcategory count for parents, type, and
    state, preserving indentation;
  - search mode: flat rows, subcategory full path, type, and state, archived
    last;
  - no color dot, no `Icon: ...` line, no inline Edit/Archive/Restore buttons;
  - main pressable row opens edit only for non-archived categories; archived
    rows static;
  - separate 44x44 ellipsis labelled `More actions for <category>` opens the
    Task 003 sheet.
- `Add category` navigates to `CategoryEditor` with no `categoryId`.
- `CategoriesScreen` no longer renders the inline form, success message, row
  error state, or archive/unarchive busy state; these move to editor/sheet/toast.
- Integrate `CategoryActionsSheet` callbacks with repository archive/unarchive,
  refresh, and shared toast (`Category archived` / `Category restored`).
- Preserve search, type filter, and list scroll when returning from editor.
- Handle states:
  - loading: spinner, search/filter hidden, Add available;
  - load error: existing recovery plus retry, search/filter hidden;
  - no categories: existing `No categories`, search/filter hidden;
  - no matches: `No matching categories` with `Clear search` and `Show all
    categories` when type filter is active;
  - non-empty search results and hierarchical default list.
- Keep keyboard handling: `keyboardShouldPersistTaps="handled"` and dismiss on
  drag.

## Test first

1. Rewrite `apps/mobile/src/screens/CategoriesScreen.test.tsx` for:
   - pinned header/search structure and scrollable list content;
   - search matching name, parent name, and path; multi-term and blank queries;
   - flat search results with path subtitle and archived matches last;
   - immediate apply filter sheet, active filter accessible state, back/backdrop
     dismissal, combined search + filter;
   - empty, loading, error, no-match, and no-filter-result states and actions;
   - compact rows without color/icon text/action buttons; parent count and
     hierarchy; ellipsis labels and separate press targets;
   - active/inactive row navigation with categoryId; archived row not editable;
     Add category navigation without id;
   - search/filter/scroll preservation after returning from editor (simulated
     through screen state/navigation mocks);
   - action sheet integration for archive/restore success, blocked reason, and
     failure/retry, with toast calls;
   - removed success message, inline form, and per-row action buttons.
2. Run `pnpm --filter @expense/mobile test -- src/screens/CategoriesScreen.test.tsx`.
   Expect failures against the current screen.

## Implementation

- Keep list computation and search in pure helpers from Task 001; do not
  duplicate hierarchy/blocker logic in the screen.
- Use `useRepositoryData` for loading categories, `useToast` for success, and
  navigation props for `CategoryEditor`.
- Reuse `AppText`, `Field`, `Button`, `EmptyState`, `Choice`, `Card`, and
  `@expo/vector-icons` as appropriate.
- Ensure search/filter state is local screen state and survives stack navigation
  away and back.

## Verification

- `pnpm --filter @expense/mobile test -- src/screens/CategoriesScreen.test.tsx`
- `pnpm --filter @expense/mobile test -- src/data/categories.test.ts src/components/CategoryActionsSheet.test.tsx`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`

## Docs

- No schema, ledger, or accounting docs change.

## Done when

- The categories screen behavior matches the agreed flow and states.
- Search/filter remain reachable while scrolling.
- Rows are compact, accessible, and free of removed controls.
- Editor and action sheet integrations pass focused tests.
