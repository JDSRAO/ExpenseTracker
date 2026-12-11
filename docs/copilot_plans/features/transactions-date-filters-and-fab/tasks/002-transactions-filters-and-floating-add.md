# 002 — Build Transactions Filters and Floating Add Action

## Goal

Replace the crowded transaction filter chips with an accessible multi-select/date filter flow and
move Add transaction to an accessible floating action above the bottom navigation.

## Dependencies and parallel work

- Depends on task 001's query contract and repository-backed filter identifiers.
- This task owns the Transactions screen integration. Filter-sheet and FAB changes share that
  screen, so implement and validate them together rather than in parallel.

## Areas to inspect

- `apps/mobile/src/screens/TransactionsScreen.tsx`
- `apps/mobile/src/data/types.ts`
- `apps/mobile/src/data/sqliteRepository.ts`
- `apps/mobile/src/App.tsx` for bottom-tab dimensions
- `apps/mobile/src/navigation/types.ts` for the existing FastEntry route
- `apps/mobile/src/screens/FastEntryScreen.tsx` for the existing date-picker pattern and entry flow
- `packages/ui` components for existing accessible field, button, sheet, and chip patterns

## Implementation outcomes

- Keep transaction search visible and provide a Filters control with an active-filter count.
- In the filter sheet, expose accessible selection groups for multi-select transaction types and
  categories, single-select account, the existing direction filter, and date range. Keep sorting
  distinct from filter selections.
- Provide All time, This month, Last month, and Custom range. Start at All time to preserve current
  list behavior. Use the existing date-picker dependency; do not add a package.
- Treat custom range endpoints as inclusive local `YYYY-MM-DD` financial dates. Present a clear
  validation message for invalid or reversed dates.
- Keep draft choices separate from applied filters. Apply commits the selections, Cancel discards
  them, and Reset clears the draft.
- Render applied filters as individually removable chips and offer Clear all.
- Use stable IDs for selected accounts/categories and repository-provided options; do not hard-code
  visible category or account names.
- Preserve loading, retryable error, and no-matching-transactions states. Include a way to broaden
  or clear filters when the result set is empty.
- Replace the top Fast entry button with an extended + Add transaction floating button. Keep its
  visible label, accessible name/role, selected/disabled semantics where applicable, and adequate
  touch target. Pressing it must navigate to the existing FastEntry route.
- Position the FAB above the persistent tab bar and device safe area. Add enough list bottom
  padding that the last transaction remains visible and tappable; verify it does not cover content
  in loading, error, or empty states.
- Ensure opening/closing the filter sheet has understandable screen-reader focus and does not rely
  on color alone to convey selection.

## Focused tests and verification

- Add focused tests for filter draft/apply/cancel/reset behavior and active-filter removal where
  supported by existing mobile test patterns.
- Verify the FAB has an accessible name and opens the existing FastEntry route.
- Verify custom date values retain their local calendar day and invalid ranges cannot be applied.
- Run:
  - `pnpm --filter @expense/mobile test`
  - `pnpm typecheck`
  - `pnpm lint`

## Documentation

- No schema, accounting, report, ADR, data-dictionary, or roadmap changes are expected.
- Do not change the report refund-attribution policy or add account/category/report filter screens.

## Completion criteria

- The screen provides the approved multi-select/date filter experience and preserves search,
  direction, sorting, workspace isolation, and existing transaction-entry behavior.
- Active filters are visible and removable; Apply, Cancel, Reset, and Clear all work as specified.
- The FAB is reachable, accessible, does not overlap list content or bottom navigation, and opens
  the existing FastEntry flow.
- Focused tests and the listed test, typecheck, and lint commands pass.
