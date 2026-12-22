# 004 - Complete and archive plan

**Status:** done

Plan: [Savings allocations and debt goals](../plan.md)

## Goal and scope

Audit the persisted plan/task statuses, verification evidence, and references before archiving.

## Prerequisites and verified files

Depends on [001 - Define goal and progress contracts](001-goal-and-progress-contracts.md), [002 - Persist goals and extend backup](002-goal-persistence-and-backup.md), and [003 - Add goal read model and mobile workflow](003-goal-read-model-and-mobile-workflow.md). Review this plan, all tasks, `docs/roadmap.md`, schema/data dictionary, and incoming links.

## Completion and archive gate

Confirm the persisted plan and every task status are consistent; require tasks 001–003 `done`; confirm domain, validation, ledger, reporting, database, mobile, accounting, typecheck, and lint verification passed and all acceptance criteria are evidenced. Otherwise keep the folder in `new/`. Before moving, rebase any external relative links whose targets would change. When the audit passes, set this task `done` and the plan `completed`, move the whole folder to `docs/copilot_plans/completed/savings-debt-goals/`, update the roadmap and any incoming plan links to the completed location, and verify every internal, external, and incoming link after the move.

## Executed audit evidence

- Plan status: `completed`; tasks 001–003: `done`; task 004: `done`.
- AC-01: task 001 boundary contracts and task 003 goal workflow evidence.
- AC-02: task 001 shortfall/archive invariants and task 003 mobile shortfall/archive evidence.
- AC-03: task 001 liability progress contracts and task 003 reporting/mobile regression evidence.
- AC-04: task 002 migration, operation-log, backup/restore, and rollback evidence.
- AC-05: task 003 mobile state and accessibility evidence.
- `pnpm typecheck`: passed on raw rerun across all 9 package tasks.
- `pnpm lint`: 9 package tasks passed.
- `pnpm test:accounting`: ledger 24 tests and database 32 tests passed.
- `pnpm --filter @expense/mobile test`: 15 files and 83 tests passed.
- `pnpm --filter @expense/database test`: 32 tests passed.
- `pnpm --filter @expense/domain test`: 1 test passed.
- `pnpm --filter @expense/validation test`: 5 tests passed.
- `pnpm --filter @expense/ledger test`: 24 tests passed.
- `pnpm --filter @expense/reporting test`: 8 tests passed.
- The selected folder's external relative links were reviewed; internal links remain valid under the folder move. The roadmap now records savings and debt goals as completed and links to this archived plan; legacy plans remain unchanged.
