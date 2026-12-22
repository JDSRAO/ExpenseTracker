# 004 - Complete and archive plan

**Status:** pending

Plan: [Savings allocations and debt goals](../plan.md)

## Goal and scope

Audit the persisted plan/task statuses, verification evidence, and references before archiving.

## Prerequisites and verified files

Depends on [001 - Define goal and progress contracts](001-goal-and-progress-contracts.md), [002 - Persist goals and extend backup](002-goal-persistence-and-backup.md), and [003 - Add goal read model and mobile workflow](003-goal-read-model-and-mobile-workflow.md). Review this plan, all tasks, `docs/roadmap.md`, schema/data dictionary, and incoming links.

## Completion and archive gate

Confirm the persisted plan and every task status are consistent; require tasks 001–003 `done`; confirm domain, validation, ledger, reporting, database, mobile, accounting, typecheck, and lint verification passed and all acceptance criteria are evidenced. Otherwise keep the folder in `new/`. Before moving, rebase any external relative links whose targets would change. When the audit passes, set this task `done` and the plan `completed`, move the whole folder to `docs/copilot_plans/completed/savings-debt-goals/`, update the roadmap and any incoming plan links to the completed location, and verify every internal, external, and incoming link after the move.
