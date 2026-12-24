# 006 - Add navigation and interaction verification

**Status:** pending

## Goal

Verify navigation, workspace scope, report interactions, and accessibility states end to end in the mobile package.

## Prerequisites

- [Main plan](../plan.md)
- [002 - Add workspace settings](002-workspace-settings.md)
- [003 - Refocus account and budget monitoring](003-monitoring-screens.md)
- [005 - Add phased report charts](005-phased-report-charts.md)

## Scope

- Add focused tests for all five tabs and Workspace settings navigation.
- Test workspace switching and stale report/filter reset.
- Test account/budget empty states and management navigation.
- Test chart/text fallback, active filters, export states, and recovery states.
- Cover narrow layout and dynamic text where the test infrastructure permits.

## Verification and docs

- Run `pnpm --filter @expense/mobile test`.
- Run `pnpm --filter @expense/reporting test`.
- Run `pnpm --filter @expense/mobile typecheck`.
- Run `pnpm typecheck`.
- Run `pnpm lint`.

## Completion criteria

- Existing bottom-navigation tests still pass and cover five tabs.
- Workspace settings does not leak another workspace’s configuration.
- Reports retain filter/export/retry behavior after chart presentation changes.
- No mobile test depends on duplicate accounting calculations.
