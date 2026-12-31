**Status:** pending

# 008 - Complete verification and archive

[Back to plan](../plan.md)

## Prerequisites

- [001 - Define report navigation and detail contract](001-report-navigation-contract.md)
- [002 - Build reports overview](002-build-reports-overview.md)
- [003 - Add report detail route](003-add-report-detail-route.md)
- [004 - Implement category and account drilldowns](004-category-account-drilldowns.md)
- [005 - Consolidate filters and contextual exports](005-filters-contextual-exports.md)
- [006 - Add empty recovery and accessibility states](006-empty-recovery-accessibility.md)
- [007 - Add focused reports journey tests](007-reports-journey-tests.md)

## Goal

Complete the plan status audit and archive the entire plan only after every implementation task and required verification is complete.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/reporting test`
- `pnpm --filter @expense/import-export test`
- `pnpm test:accounting`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- Verify every task status is `done`.
- Verify the plan status can change to `completed`.
- Verify every acceptance criterion has passing evidence.
- Verify every plan/task link resolves before and after the move.
- Move the plan folder from `docs/copilot_plans/new/reports-overview-detail-redesign/` to `docs/copilot_plans/completed/reports-overview-detail-redesign/`.
- Update [roadmap.md](../../../../../docs/roadmap.md) only if repository guidance requires implemented-feature status to change.
- Update incoming links in other plans that refer to this plan location.
- Preserve the same targets when rebasing relative links for the moved folder.
