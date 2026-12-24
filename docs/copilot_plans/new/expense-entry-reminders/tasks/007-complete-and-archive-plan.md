# 007 - Complete and archive plan

**Status:** pending

[Back to plan](../plan.md)

## Dependencies

- [001 - Define reminder contract](001-define-reminder-contract.md)
- [002 - Implement notification scheduling](002-implement-notification-scheduling.md)
- [003 - Add Settings reminder UX](003-add-settings-reminder-ux.md)
- [004 - Add notification navigation](004-add-notification-navigation.md)
- [005 - Add reminder tests](005-add-reminder-tests.md)
- [006 - Update reminder documentation](006-update-reminder-documentation.md)

## Goal

Audit implementation status, required verification, links, and roadmap consistency before archiving.

## Scope

Verify every preceding task is `done`, the plan is `completed`, and all required verification has
passed. Required verification includes:

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`
- Android and iOS native reminder verification.
- Native response navigation verification.

`pnpm test:accounting` is required only if implementation crosses an accounting or ledger boundary;
the approved plan does not.

Before moving the folder, rebase external relative links whose resolution changes with the move
from `docs/copilot_plans/new/expense-entry-reminders/` to
`docs/copilot_plans/completed/expense-entry-reminders/`.

After the move, update incoming relative links in other plans that target this plan.

## Completion criteria

- All plan/task status fields pass the audit.
- The plan is moved from `new/` to `completed/`.
- Plan and task links resolve after the move.
- Roadmap status and links match the completed plan.
- Do not archive if any required verification is missing or failed.
