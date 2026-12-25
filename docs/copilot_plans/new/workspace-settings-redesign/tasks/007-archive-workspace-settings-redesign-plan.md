# 007 - Archive workspace settings redesign plan

**Status:** pending

Plan: [Workspace settings redesign](../plan.md)

## Prerequisites

- [001 - Add account opening balance section](001-add-account-opening-balance-section.md)
- [002 - Add account archive action](002-add-account-archive-action.md)
- [003 - Add budget archive action](003-add-budget-archive-action.md)
- [004 - Redesign workspace settings rows](004-redesign-workspace-settings-rows.md)
- [005 - Replace switcher settings button with gear](005-replace-switcher-settings-with-gear.md)
- [006 - Update tests and validate](006-update-tests-and-validate.md)

## Goal

Archive the completed plan once every task is done and verified.

## Audit steps

1. Confirm `plan.md` and every task file show `**Status:** done` for tasks, and `**Status:** completed` for the plan.
2. Confirm the verification for tasks 001 through 006 passed.
3. Move the folder from `docs/copilot_plans/new/workspace-settings-redesign/` to `docs/copilot_plans/completed/workspace-settings-redesign/`.
4. Check that the relative links in `plan.md` and every task file still resolve. The folder moves one level under `completed/` but keeps the same depth, so links to the repo root (`../../../../../`) and to sibling task files need no rewriting. Confirm this by checking each link after the move.
5. Check whether any other plan links to this folder. Update those links if they exist.

## Completion gate

Do not move the folder unless every preceding task is `done` and its verification passed. If the gate fails, leave the plan in `new/`.

## Completion criteria

- The plan folder is in `docs/copilot_plans/completed/`.
- All links resolve.
