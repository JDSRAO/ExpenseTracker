# 005 - Complete and archive plan

**Status:** pending

Plan: [../plan.md](../plan.md)

## Goal
Audit the plan and every task, run the full mobile verification, then archive the plan folder to `docs/copilot_plans/completed/` only if everything has passed.

## Prerequisites
- [001 - Extract shared create-workspace form](001-extract-shared-create-workspace-form.md)
- [002 - Wire header picker to shared form](002-wire-header-picker-create-form.md)
- [003 - Wire switcher sheet to shared form](003-wire-switcher-create-form.md)
- [004 - Cross-surface journey tests](004-cross-surface-journey-tests.md)

## Scope and files to inspect
- [docs/copilot_plans/new/workspace-create-cancel/plan.md](../plan.md) and every file in `tasks/`.
- Target folder: `docs/copilot_plans/completed/workspace-create-cancel/`.

## Steps
1. Verify every task status is `done` and every required verification has passed. If any task is not `done`, stop and leave the plan in `new/`.
2. Run the verification:
   - `pnpm --filter @expense/mobile typecheck`
   - `pnpm --filter @expense/mobile lint`
   - `pnpm --filter @expense/mobile test`
3. Confirm each acceptance criterion AC-01 to AC-09 in the plan traceability table has a passing verification.
4. Set `plan.md` to `completed` and this task to `done`, then persist both.
5. Move the whole folder from `docs/copilot_plans/new/workspace-create-cancel/` to `docs/copilot_plans/completed/workspace-create-cancel/`.
6. Verify the plan and task links still resolve after the move. This plan has no external links to rebase, and no other plans link to it.

## Completion criteria
- All four prerequisite tasks and the three verification commands pass before the move.
- The folder is under `docs/copilot_plans/completed/workspace-create-cancel/` with `plan.md` and `tasks/`.
- No roadmap or ADR edits are made by this task.
