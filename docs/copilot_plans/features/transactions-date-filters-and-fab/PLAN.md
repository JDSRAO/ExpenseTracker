# Transaction Filters and Floating Add Action

## Goal and user value

Make the Transactions screen easier to use by allowing users to combine multiple type and category
filters with a single account and date range. Move the primary add action to an accessible floating
button that is easier to reach without changing the existing transaction-entry flow.

## Scope

- Replace the current collection of always-visible filter chips with a Filters control and an
  accessible filter sheet. Keep transaction search visible.
- Support multi-select transaction types and categories, a single selected account, the existing
  direction filter, and the existing sort choices.
- Add All time, This month, Last month, and Custom range date choices. Default to All time to retain
  the current unfiltered-history behavior.
- Show applied filter chips that users can remove individually, plus Clear all.
- Add Apply, Cancel, and Reset behavior for filter-sheet edits.
- Replace the top Fast entry button with an extended floating + Add transaction button above the
  bottom tabs and device safe area.
- Keep all filtering local and repository-backed. Preserve the existing FastEntry destination.

## Exclusions

- No changes to accounting, ledger posting, money calculations, reports, refund attribution, or
  transaction persistence.
- No schema changes, migrations, new dependencies, or date changes to account/category screens.
- No category/account management screens or report filter UX.
- No change to navigation destinations or the FastEntry flow.
- Do not update `docs/roadmap.md` as part of planning or implementation of this plan.

## Assumptions and decisions

- Multi-select type/category values combine with OR within their group; different groups combine
  with AND. An empty group means no restriction.
- Account remains single-select. A selected account matches a transaction when it is involved in
  that transaction's postings, including either side where applicable.
- A selected category matches a transaction when any of its split allocations use that category.
- Filter identity uses stable account/category identifiers, not display labels. Archived values
  still referenced by historical transactions remain available for filtering.
- Date bounds are inclusive local financial dates in `YYYY-MM-DD` form. No conversion through UTC
  is used to calculate the selected calendar day.
- The default date selection is All time to avoid hiding transactions users currently see.
- Transaction history filtering uses each transaction's financial date. It does not change report
  refund-period attribution.

## Current behavior and source of truth

- `apps/mobile/src/screens/TransactionsScreen.tsx` keeps search and filter state in the screen and
  renders hard-coded single-value chips for type, direction, category, account, and sort. The Fast
  entry button is currently above those filters.
- `apps/mobile/src/data/types.ts` defines `TransactionQuery` with one type, category, and account
  value and no date bounds. `TransactionView` exposes category and account labels rather than the
  complete IDs needed for reliable multi-select matching.
- `apps/mobile/src/data/query.ts` applies the current query in memory. Focused tests are in
  `apps/mobile/src/data/query.test.ts`.
- `apps/mobile/src/data/sqliteRepository.ts` loads local transactions and maps them to views. Its
  transaction query is also used internally for dashboard recent transactions and CSV export.
- `apps/mobile/src/App.tsx` defines the persistent bottom tab bar, while
  `apps/mobile/src/navigation/types.ts` defines the existing FastEntry route.
- `@react-native-community/datetimepicker` is already a mobile dependency and is used by
  `FastEntryScreen.tsx`.
- `docs/architecture.md` defines financial dates as selected local `YYYY-MM-DD` calendar dates.
  `docs/accounting-rules.md` and `docs/architecture.md` prohibit moving accounting calculations
  into the mobile UI.
- `docs/adrs/0006-refund-date-policy.md` governs category-report refund attribution; this plan does
  not alter that policy.

## Proposed architecture and data flow

1. The Transactions screen owns draft/applied filter selections and presents accessible controls.
2. The screen calls the mobile repository with typed multi-value type/category filters, one account
   identifier, and optional inclusive date bounds.
3. The repository applies criteria against transaction financial dates and stable identifiers. It
   retains enough relationship data to match split categories and all account postings without
   matching display labels.
4. The repository returns the filtered transaction views; the screen renders rows, active-filter
   summaries, and loading/error/empty states without calculating monetary values.
5. The floating Add transaction action navigates to the existing FastEntry route. It is positioned
   above the bottom tabs and safe-area inset, and list content remains reachable beneath it.

No package dependency, durable entity, schema, ADR, data-dictionary, or accounting assumption
change is expected. If implementation reveals a durable accounting assumption change, stop and
revise this plan before proceeding.

## End-to-end UX flow and important states

1. The Transactions screen opens with All time selected, preserving the existing full-history
   result set. Search remains visible; the filter control displays the count of applied filters.
2. The user opens Filters and selects one or more types and categories, optionally one account,
   direction, and a date choice. Multi-select controls expose their selected state and labels.
3. The user can choose This month or Last month, or select Custom range and enter a start and end
   date. The custom range is inclusive. An invalid range is explained and cannot be applied until
   corrected.
4. Apply runs the repository query and closes the sheet. Cancel closes without changing applied
   filters. Reset clears draft selections; Clear all removes applied filters.
5. Applied filters appear as individually removable chips. Removing a chip updates results and the
   filter count. Sort remains distinct from filtering and keeps its current behavior.
6. During reload, show a loading state. On failure, show an explicit error and retry action. If no
   transactions match, explain that filters can be broadened or cleared.
7. The extended + Add transaction floating button is reachable above the bottom tab bar, has a
   visible label and accessible name, and opens the same FastEntry modal as the existing button.
   The last transaction row remains visible and reachable and is not obscured by the FAB.

## Risks and recovery

- **Calendar date shifts:** Use local date components and preserve the `YYYY-MM-DD` contract; test
  range endpoints and month boundaries.
- **Split-category matching:** The current view joins category names for display. Use category IDs
  for filter matching so a split transaction matches any selected split category.
- **Account matching:** The current view exposes one account label. Ensure repository filter data
  accounts for each account involved in a transaction, including both sides where applicable.
- **Historical records:** Archived-but-referenced accounts/categories must remain selectable for
  filtering historical rows; do not silently omit them from filter options.
- **Filter state:** Keep draft edits isolated until Apply; Cancel must not partially change results.
  Reset and Clear all must leave search/sort behavior understandable and predictable.
- **Floating button overlap:** Respect safe areas and the tab-bar height, leave adequate list bottom
  padding, and verify scrolling, empty/error states, and touch interaction near the bottom edge.
- **Accessibility:** Use labeled controls, meaningful selected states, sufficient touch targets,
  visible text on the FAB, and predictable screen-reader focus when opening or closing the sheet.
- **Local failure behavior:** Keep repository errors visible with a retry path; never show
  success-shaped results when a query fails.

## Ordered tasks and dependencies

1. **001 — Extend transaction query and filter identity.** Add typed multi-select type/category
   criteria, a single account identifier, inclusive date bounds, and deterministic query tests.
   Update all repository call sites that construct an unfiltered query. This is the data contract
   the screen will consume.
2. **002 — Build the Transactions filters and floating Add action.** Implement the filter sheet,
   date selection, applied-filter chips, state recovery, and accessible FAB using the contract from
   task 001. This depends on task 001 because the screen must integrate the finalized query shape.

The tasks are sequential. The screen integration relies on the query contract, and the filter and
FAB changes share the Transactions screen and should be validated together.

## Feature acceptance criteria

- Users can select multiple transaction types and categories, one account, direction, and an
  inclusive date range; matching follows OR-within and AND-between semantics.
- Split-category transactions match when any selected category appears in their splits. Account
  selection matches transactions involving that account.
- All time remains the initial state and preserves the existing unfiltered result set.
- This month, Last month, and custom date filtering respect local calendar boundaries.
- Existing search, direction, sort, workspace isolation, and FastEntry navigation remain intact.
- Apply, Cancel, Reset, individual chip removal, Clear all, loading, retryable error, and no-results
  states behave as described.
- The labeled floating Add transaction action is accessible, sits above the tab bar/safe area, and
  never obscures the last list item.
- Filtering and screen rendering do not introduce UI-layer money calculations or alter accounting
  behavior.
- Focused tests and required mobile test, typecheck, and lint commands pass.
