# 005 - Verify and archive plan

**Status:** pending

Plan: [category-management-ux](../plan.md)

## Prerequisites

- [001 - Category data, search, and color contract](001-category-data-search-and-color-contract.md)
- [002 - Dedicated category editor screen](002-category-editor-screen.md)
- [003 - Category actions sheet](003-category-actions-sheet.md)
- [004 - Categories list redesign](004-categories-list-redesign.md)

## Goal

Verify all plan work and required checks pass, then file the completed plan
folder under `docs/copilot_plans/completed/category-management-ux/`.

## Scope

- Audit persisted plan and task statuses.
- Confirm every task's done criteria and required verification passed.
- Confirm no unintended changes to roadmap status, database schema, ledger,
  reporting, backup, or accounting behavior.
- Confirm no broken relative links in the plan and task files.
- Move the entire plan folder only after the audit passes.

## Archive gate

1. Verify every preceding task status is `done`, not `pending`, `in_progress`,
   or `blocked`, and all required verification commands passed.
2. Verify plan status can be set to `completed` with `docs/roadmap.md`
   unchanged.
3. Before moving, check any external relative links that resolve differently
   after the move (none expected for a new plan, but verify).
4. When the audit passes, mark this task `done`, set plan status to `completed`,
   and move `docs/copilot_plans/new/category-management-ux/` (including
   `plan.md` and all `tasks/` files) to
   `docs/copilot_plans/completed/category-management-ux/`.
5. After the move, verify all links inside the completed plan and any incoming
   relative links from other plans resolve. Do not move if any task is
   incomplete, blocked, or missing verification.

## Required verification commands

- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`
- `pnpm typecheck`
- `pnpm lint`

Run `pnpm test:accounting` only if implementation unexpectedly changes
accounting, ledger, database, transfer, refund, card, import, budget, or
migration behavior; no such change is planned.

## Docs review

- Confirm `docs/roadmap.md` was not edited by this plan.
- Confirm data dictionary/schema docs still accurately describe optional stored
  category `color`/`icon`; update them only if implementation changed stored
  record semantics.

## Done when

- All preceding tasks are `done` and verification passed.
- Plan and task status fields are accurate.
- The complete folder is moved to
  `docs/copilot_plans/completed/category-management-ux/` with all links valid.
