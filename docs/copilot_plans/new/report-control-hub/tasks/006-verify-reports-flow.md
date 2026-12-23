**Status:** pending

# 006 - Verify Reports Flow

[Back to plan](../plan.md)

## Dependencies

- [002 - Recompose report hub](002-recompose-report-hub.md)
- [003 - Simplify filter sheet](003-simplify-filter-sheet.md)
- [004 - Simplify report output and export](004-simplify-report-output-and-export.md)
- [005 - Add report hub tests](005-add-report-hub-tests.md)

## Goal

Verify report discovery, filtering, output, and export across themes and mobile layouts.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/reporting test`
- `pnpm test:accounting`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- Inspect narrow phone layouts and 130% text scaling.
- Inspect loading, no-data, unavailable, custom-range, and export states.

## Outcomes

- Confirm a common report is reachable quickly.
- Confirm advanced reports and filters remain discoverable.
- Confirm report names, values, and controls do not clip or truncate unexpectedly.
- Confirm apply/cancel and export behavior remain accessible.
- Confirm report parameters and refund policy remain correct.

## Completion criteria

- All required commands pass or have a repository-specific recorded blocker.
- The reports flow remains usable on narrow mobile layouts.
- No report calculation or export behavior is changed unintentionally.
