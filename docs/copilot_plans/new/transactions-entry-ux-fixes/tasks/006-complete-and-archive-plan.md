# 006 - Complete and archive plan

**Status:** pending

## Goal

Verify that every task is done and every required check has passed. Then mark the plan completed and move the plan folder to `docs/copilot_plans/completed/`.

## Prerequisites

- [001 - Fix amount keyboard and validation](001-fix-amount-keyboard-and-validation.md)
- [002 - Add Field trailing slot](002-add-field-trailing-slot.md)
- [003 - Add search clear and filter icon](003-add-search-clear-and-filter-icon.md)
- [004 - Add applied filter summary](004-add-applied-filter-summary.md)
- [005 - Add transactions screen tests](005-add-transactions-screen-tests.md)

Main plan: [../plan.md](../plan.md)

## Scope

1. Run the verification commands:
   - `pnpm --filter @expense/mobile typecheck`
   - `pnpm --filter @expense/mobile lint`
   - `pnpm --filter @expense/mobile test`
   - `pnpm --filter @expense/ui typecheck`
   - `pnpm --filter @expense/ui lint`
   - `pnpm --filter @expense/ui test`
2. Audit the `Status` fields in [../plan.md](../plan.md) and tasks 001–005. Every task must be `done`, and each task's verification must have passed.
3. If the audit passes, set this task to `done` and the plan to `completed`.
4. Move the whole folder from `docs/copilot_plans/new/transactions-entry-ux-fixes/` to `docs/copilot_plans/completed/transactions-entry-ux-fixes/`.
5. Check the relative links in the moved files. Confirm that `plan.md` and the task links resolve.

## Gate

If any task is not `done`, any required check fails, or the plan is not ready, do not move the folder. Leave the plan under `new/` and report what is blocking completion.

## Verification

- All six commands above pass.
- No broken relative links after the move.

## Completion criteria

- [ ] Commands above pass.
- [ ] Task and plan statuses audited.
- [ ] Plan status is `completed`; this task is `done`.
- [ ] Folder moved to `docs/copilot_plans/completed/transactions-entry-ux-fixes/` and links verified.
