# Complete and archive plan

**Status:** pending

**Plan:** [Full plain-language pass](../plan.md)

## Goal and scope

Audit every preceding task, confirm required verification, persist completed statuses, and move this entire plan folder to `docs/copilot_plans/completed/plain-language-pass/`.

## Dependencies and files to inspect

Depends on `001-accounts-screen-copy` through `010-csv-import-copy`.

**Prerequisite task files:** [001 - Accounts screen copy](001-accounts-screen-copy.md); [002 - Transaction screen copy](002-transaction-screen-copy.md); [003 - Shared UI labels](003-shared-ui-labels.md); [004 - Data-layer display strings](004-data-layer-display-strings.md); [005 - Service error mapping](005-service-error-mapping.md); [006 - Budget screen copy](006-budget-screen-copy.md); [007 - Goals screen copy](007-goals-screen-copy.md); [008 - Reports screen copy](008-reports-screen-copy.md); [009 - About and settings copy](009-about-settings-copy.md); [010 - CSV import copy](010-csv-import-copy.md).

## Outcomes and invariants

Keep the plan under `docs/copilot_plans/new/` until all prerequisite task statuses are `done`, all required verification has passed, and the plan status is eligible to become `completed`. Then set this task to `done`, set the plan to `completed`, move the whole folder, and verify all links resolve in the completed location.

## Verification and docs

Verify each plan/task status field, every prerequisite completion criterion and verification section, and the documented acceptance-criteria evidence. If any task is not `done`, verification is missing or failed, or the plan status is not eligible, leave the folder under `new/` and correct the blocker.

Verification requirements:

- [ ] All 10 P0 tasks have status `done`.
- [ ] Plan status is `completed`.
- [ ] For each task, the verification section confirms: tests pass (`pnpm test:accounting`, `pnpm typecheck`, `pnpm lint`), plain copy is present in the rendered UI, and no regressions were introduced.
- [ ] The vocabulary map has been reviewed and all ~30 terms have plain alternatives applied.
- [ ] No raw IDs, enum codes, or ISO dates are displayed to users in any screen.
- [ ] Service error mapping produces plain copy for all error types.
- [ ] The plan folder is moved to `docs/copilot_plans/completed/plain-language-pass/`.
- [ ] All links and references to the plan resolve correctly from the new location.

## Completion criteria

All preceding tasks are `done`, required verification has passed, this task is `done`, the plan is `completed`, and the whole folder resolves at `docs/copilot_plans/completed/plain-language-pass/`. At that point, the plan may be referenced as a completed plan and its tasks may be closed.
