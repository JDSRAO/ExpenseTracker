**Status:** pending

# 006 - Verify Dashboard Hierarchy

[Back to plan](../plan.md)

## Dependencies

- [003 - Recompose populated dashboard](003-recompose-populated-dashboard.md)
- [004 - Recompose dashboard states](004-recompose-dashboard-states.md)
- [005 - Update dashboard tests](005-update-dashboard-tests.md)

## Goal

Verify the hierarchy across themes, narrow layouts, text scaling, and dashboard states.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/ui test`
- `pnpm test:accounting`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- Inspect dark/light phone layouts at narrow and standard widths.
- Inspect 130% text scaling or the platform equivalent.

## Outcomes

- Confirm one primary financial value remains identifiable.
- Confirm no repeated equal-weight card stack remains.
- Confirm currency values wrap or resize without clipping.
- Confirm period, workspace, retry, and recent-transaction targets remain usable.
- Confirm empty, loading, and error states remain accurate.

## Completion criteria

- All required commands pass or have a repository-specific recorded blocker.
- Critical dashboard states remain readable and accessible.
- No unverified visual claim replaces an observable pass/fail result.
