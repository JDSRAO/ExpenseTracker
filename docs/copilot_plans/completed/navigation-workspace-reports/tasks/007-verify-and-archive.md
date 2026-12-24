# 007 - Complete verification and archive

**Status:** done

## Goal

Audit every predecessor task, verify required commands and persisted statuses, then archive the completed plan.

## Prerequisites

- [Main plan](../plan.md)
- [001 - Define navigation and report contracts](001-navigation-report-contracts.md)
- [002 - Add workspace settings](002-workspace-settings.md)
- [003 - Refocus account and budget monitoring](003-monitoring-screens.md)
- [004 - Build accessible report presentation](004-accessible-report-presentation.md)
- [005 - Add phased report charts](005-phased-report-charts.md)
- [006 - Add navigation and interaction verification](006-navigation-interaction-tests.md)

## Scope

Before archiving:

1. Set this task to `in_progress`.
2. Audit [plan.md](../plan.md) and every task status.
3. Confirm every predecessor is `done`.
4. Confirm required verification for the mobile, reporting, accounting, typecheck, and lint work has passed.
5. Rebase external relative Markdown links if the move changes resolution.
6. Set this task to `done` and the plan to `completed`.
7. Move the entire plan folder from `docs/copilot_plans/new/navigation-workspace-reports/` to `docs/copilot_plans/completed/navigation-workspace-reports/`.
8. Verify links after the move, including incoming links in other plans.

Do not mark the plan complete or move the folder if any required task is incomplete or verification is missing or failed.

## Required verification

- `pnpm test:accounting`
- `pnpm --filter @expense/reporting test`
- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`
- Any focused UI/accessibility verification listed by predecessor tasks

## Completion criteria

- Every predecessor task and its verification is complete.
- Plan and task statuses are consistent.
- The plan folder is under `docs/copilot_plans/completed/navigation-workspace-reports/`.
- Plan/task links resolve after the move.

## Final verification audit

**Status:** done

Predecessor audit:

- [001 - Define navigation and report contracts](001-navigation-report-contracts.md): done.
- [002 - Add workspace settings](002-workspace-settings.md): done.
- [003 - Refocus account and budget monitoring](003-monitoring-screens.md): done.
- [004 - Build accessible report presentation](004-accessible-report-presentation.md): done.
- [005 - Add phased report charts](005-phased-report-charts.md): done.
- [006 - Add navigation and interaction verification](006-navigation-interaction-tests.md): done.

Required command results:

- `pnpm test:accounting`: pass; ledger 26 tests and database 53 tests passed.
- `pnpm --filter @expense/reporting test`: pass; 10 tests passed.
- `pnpm --filter @expense/mobile test`: pass; 34 files and 264 tests passed.
- `pnpm typecheck`: pass on rerun; 9 package tasks passed.
- `pnpm lint`: pass; 9 package tasks passed.
- `pnpm --filter @expense/ui test`: pass as the recorded focused shared-UI verification; 10 tests passed.

Documentation audit:

- README and mobile package README: implementation remains accurate; no change required.
- Report definitions and export-format guides: chart presentation, exact text fallback, staged filters,
  and XLSX/PDF behavior are documented; no change required.
- Architecture and accounting rules: mobile/reporting boundaries and exact-money/immutable-ledger
  requirements remain unchanged; no change required.
- Schema and migrations, data dictionary, and accounting rules: no durable schema or migration
  change exists in tasks 001-006; explicitly unaffected.
- Roadmap: not edited; task instructions prohibit roadmap status/content edits.
- No incoming Markdown links to `navigation-workspace-reports` exist outside this folder.
