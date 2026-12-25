# 006 - Update tests and validate

**Status:** pending

Plan: [Workspace settings redesign](../plan.md)

## Prerequisites

- [001 - Add account opening balance section](001-add-account-opening-balance-section.md)
- [002 - Add account archive action](002-add-account-archive-action.md)
- [003 - Add budget archive action](003-add-budget-archive-action.md)
- [004 - Redesign workspace settings rows](004-redesign-workspace-settings-rows.md)
- [005 - Replace switcher settings button with gear](005-replace-switcher-settings-with-gear.md)

## Goal

Confirm that the full feature passes the mobile test, type, and lint checks, and that no stale tests remain.

## Scope

- Review the test files touched by 001 through 005 for leftover assertions about the removed inline controls or the old "Open Settings" label.
- Run the mobile checks.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`
- Accounting tests (`pnpm test:accounting`) are not required, because no file under `packages/` changes. If any `packages/` file changes, stop and amend this plan first, because the scope excludes package changes.

## Completion criteria

- AC-1 through AC-6 pass in the test suite.
- All three commands succeed.
