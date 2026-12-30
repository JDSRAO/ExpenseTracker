# 007 - Complete and archive plan

**Status:** pending

## Relative links

- [Plan](../plan.md)
- [001 - Add goal-tab test coverage](001-add-goal-tab-test-coverage.md)
- [002 - Add goal detail route](002-add-goal-detail-route.md)
- [003 - Redesign savings goal cards](003-redesign-savings-goal-cards.md)
- [004 - Redesign debt goal cards](004-redesign-debt-goal-cards.md)
- [005 - Consolidate capacity and accessibility states](005-consolidate-capacity-and-states.md)
- [006 - Verify UX and update documentation](006-verify-goals-redesign.md)

## Goal

Audit implementation evidence, persist final statuses, and archive the completed plan only after
all gates pass.

## Prerequisites

Tasks 001–006 must be `done`.

## Scope

- Verify every plan/task status and every acceptance criterion.
- Confirm focused mobile tests, `pnpm test:accounting`, `pnpm typecheck`, `pnpm lint`, and
  `pnpm test` have passed.
- Confirm no unverified implementation remains.
- Update [roadmap.md](../../../../roadmap.md) status and plan links only when the implementation is
  complete and verified.
- Set this plan status to `completed` and all task statuses to `done`.
- Move the entire folder from `docs/copilot_plans/new/goals-tab-redesign/` to
  `docs/copilot_plans/completed/goals-tab-redesign/`.
- Rebase any relative links whose resolution changes with the move.
- Verify all plan/task links resolve after the move.

## Archive gate

Do not mark this task done, do not mark the plan completed, and do not move the folder unless all
preceding tasks are done and required verification has passed. If any task is blocked or verification
fails, keep the plan in `new/`, preserve the audit evidence, and continue or resolve the blocker.
