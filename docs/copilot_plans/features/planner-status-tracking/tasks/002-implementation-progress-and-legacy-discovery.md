# 002 — Persist implementation progress and preserve legacy discovery

## Goal

Update the implementation workflow to execute plans from the new planner location, retain support
for existing feature plans, and keep persisted plan/task statuses synchronized with execution.

## Scope

- Update `.github/skills/implement-plan/SKILL.md` to discover plans in both
  `docs/copilot_plans/new/<slug>/plan.md` and
  `docs/copilot_plans/features/<slug>/PLAN.md`.
- Preserve ambiguity handling across both roots and do not infer completion when a legacy plan has
  no status metadata.
- Replace the blanket rule that plan/task files are read-only with explicit, limited status
  updates; keep all other planning content read-only during implementation.
- Keep session `todos` and `todo_deps` for orchestration, but require their task status to remain
  consistent with the corresponding persisted task status.
- Set a task to `in_progress` before work starts; update it to `done` only after validation passes;
  use `blocked` for unrecoverable blockers and explain the reason in the task report and artifact.
- Set the overall plan to `in_progress` when implementation begins, to `completed` only when every
  task is `done`, and to `blocked` when work cannot proceed because a task is blocked. Specify how
  to recalculate after task transitions and how a resumed plan returns to `in_progress`.
- Keep validation, supervision, task ordering, and the rule against changing roadmap status intact.

## Prerequisites and dependencies

- Depends on task 001 for the canonical new location, task status vocabulary, and lifecycle
  semantics.

## Files and guidance to inspect

- `.github/skills/implement-plan/SKILL.md`
- `.github/skills/planner/SKILL.md`
- `docs/copilot_plans/features/planner-status-tracking/PLAN.md`
- `docs/copilot_plans/features/planner-status-tracking/tasks/001-planner-output-and-status-contract.md`
- Existing plans under `docs/copilot_plans/features/` as representative legacy format.

## Outcomes and invariants

- New plans are discoverable at the new lower-case path; existing `features/PLAN.md` plans remain
  eligible without migration.
- When multiple plans are eligible across either root, the implementation workflow asks which one
  to use.
- Persisted task and plan statuses are updated at explicit execution milestones, and session todos
  remain in use.
- Task content other than status is not modified by the implementation workflow.
- A task or plan is never marked done/completed without its required validation evidence.
- The implementation workflow does not modify the product roadmap.

## Verification

- Search the updated skills for all plan-root references and confirm both new and legacy paths are
  consistently handled.
- Check that no remaining rule says planning artifacts are wholly read-only or that statuses are
  tracked only in session todos.
- Documentation-only change; no build or test command is required.

## Completion criteria

- The implementation skill locates both new and legacy plan layouts and preserves selection
  behavior.
- Task and plan status changes, synchronization with session todos, blocked recovery, and
  completion criteria are explicit.
- Product code, existing plans, and roadmap status remain unchanged.
