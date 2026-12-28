# 008 - Complete and archive plan

**Status:** pending

**Plan:** [Subcategory management](../plan.md)

## Goal

Complete the persisted status audit and archive the plan only after all work and verification pass.

## Dependencies

Depends on every preceding task.

**Prerequisite task files:**
[001 - Define hierarchy contracts](001-hierarchy-contracts.md),
[002 - Add default category seed](002-default-category-seed.md),
[003 - Rebuild category management UI](003-category-management-ui.md),
[004 - Apply exact leaves to entry](004-entry-leaf-selection.md),
[005 - Aggregate reports and budgets](005-report-budget-rollup.md),
[006 - Update import, export, and backup](006-import-export-backup.md),
[007 - Verify hierarchy workflows](007-hierarchy-verification.md).

## Audit

- Confirm every task status is `done`; leave failed or blocked work in place and use `blocked`.
- Confirm `plan.md` status is `completed` only if every acceptance criterion and required verification
  passes.
- Audit all external and relative links in the plan and task files.
- Rebase links that will change after moving the folder.
- Update MVP roadmap status and links only after implementation is complete.
- Move the whole `subcategory-management` folder from `docs/copilot_plans/new/` to
  `docs/copilot_plans/completed/`.
- Update incoming links in existing plans that target this plan's former location.
- Verify every plan/task link resolves after the move.

## Completion criteria

- Every prerequisite task is done and required verification has passed.
- Plan and task statuses are persisted consistently.
- The complete folder is located under `docs/copilot_plans/completed/`.
- No incomplete plan remains under `new/subcategory-management`.
