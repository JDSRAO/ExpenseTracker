# 003 - Complete and archive plan

**Status:** pending

Plan: [Repeat past transactions](../plan.md)

## Goal and scope

Audit this plan's completion and archive it only after every implementation task and required verification has passed.

## Prerequisites and verified files

Depends on [001 - Define repeat-draft contract](001-repeat-draft-contract.md) and [002 - Add repeat action and Fast Entry handoff](002-repeat-action-and-entry-handoff.md). Review this plan, every task status, test evidence, `docs/roadmap.md`, and links to this plan.

## Completion and archive gate

Confirm the persisted plan status and every task status are consistent, tasks 001 and 002 are `done`, required mobile tests, `pnpm typecheck`, and `pnpm lint` passed, and every acceptance criterion is verified. If any check fails or status is not `done`, keep this plan in `new/` and correct the blocker. Before moving, rebase any external relative links whose targets would change. When the audit passes, set this task to `done` and the plan to `completed`, then move the whole folder to `docs/copilot_plans/completed/repeat-transactions/`. Update the roadmap and any incoming plan links to the completed location; verify all internal, external, and incoming links after the move.
