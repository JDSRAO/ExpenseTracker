# 001 — Define planner output and persisted status contract

## Goal

Make the shared planner skill the canonical definition of the new plan folder layout and persisted
plan/task statuses, and align its entry-point profiles and repository guidance.

## Scope

- Update `.github/skills/planner/SKILL.md` with the new plan and task paths, filenames, initial
  statuses, and plan/task status vocabularies.
- Define the lifecycle precisely: new plans start `planned`; implementation starts
  `in_progress`; plans become `completed` only when all tasks are `done`; plans become `blocked`
  when work cannot proceed because a task is blocked. Clarify how a resumed blocked plan returns to
  `in_progress`.
- Define task statuses as `pending`, `in_progress`, `done`, and `blocked`, including when the
  orchestrator changes each status.
- Update `.github/agents/planner.agent.md` and `.opencode/agents/planner.md` to point to the shared
  skill and state the new destination without duplicating the full lifecycle rules.
- Update `AGENTS.md` and `docs/ai-workflows.md` so they no longer describe the old feature folder
  as the output destination for new plans.
- Preserve the planner's approval-before-persistence boundary and prohibition on product-code and
  roadmap edits.

## Prerequisites and dependencies

- None. This task establishes the path and status contract consumed by task 002.

## Files and guidance to inspect

- `.github/skills/planner/SKILL.md`
- `.github/agents/planner.agent.md`
- `.opencode/agents/planner.md`
- `AGENTS.md`
- `docs/ai-workflows.md`
- `docs/copilot_plans/features/planner-status-tracking/PLAN.md`

## Outcomes and invariants

- The only destination for newly created plans in planner guidance is
  `docs/copilot_plans/new/<plan-folder>/plan.md`.
- Task files are created under `docs/copilot_plans/new/<plan-folder>/tasks/`.
- A newly persisted plan has status `planned`; each new task has status `pending`.
- Legacy plan locations are described as existing plans, not destinations for new plans.
- The shared planner skill remains the detailed source of truth; profiles remain concise.

## Verification

- Search the updated files for old-path references and confirm each remaining reference explicitly
  describes existing/legacy plans rather than new output.
- Confirm every updated profile still directs users to the shared `planner` skill.
- Documentation-only change; no build or test command is required.

## Completion criteria

- The new location, lower-case `plan.md`, initial statuses, and lifecycle appear consistently in
  the shared skill and relevant guidance.
- The two profiles correctly defer detailed behavior to the shared skill.
- No existing plan, product code, or roadmap status is changed.
