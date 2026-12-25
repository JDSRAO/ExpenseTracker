# 005 - Complete and archive plan

**Status:** pending

## Goal

Verify every report-visualization task and archive this plan only after all work and verification
passes.

## Primitives

- Relative plan: [../plan.md](../plan.md)
- Prerequisite tasks:
  - [001 - Define chart presentation contracts](001-chart-presentation-contracts.md)
  - [002 - Add reusable report chart primitives](002-reusable-chart-primitives.md)
  - [003 - Integrate reports screen visuals](003-integrate-reports-screen.md)
  - [004 - Add chart invariant and accessibility tests](004-chart-tests-and-docs.md)

## Scope

- Recheck every task status and every acceptance criterion.
- Confirm required verification commands passed and no verification is missing or failed.
- Set this task and the main plan to `done`/`completed` only after the audit passes.
- Move the whole `reports-visualizations` folder from `docs/copilot_plans/new/` to
  `docs/copilot_plans/completed/`.
- Rebase any external relative Markdown links affected by the move while preserving targets.
- Update incoming links in other plans that refer to this former location.
- Verify every internal and external Markdown link resolves after the move.

## Completion gate

Do not mark this task done, mark the plan completed, or move the folder if:

- any prerequisite task is not `done`;
- required reporting, UI, mobile, accounting, typecheck, lint, or workspace tests are missing or
  failing;
- any acceptance criterion lacks a task and verification mapping;
- plan/task status fields or task links are inconsistent.

If the gate fails, leave the plan under `docs/copilot_plans/new/reports-visualizations/`,
keep this task pending or blocked, and correct the remaining work.
