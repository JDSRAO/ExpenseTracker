# Planner Status Tracking and Plan Storage

**Status:** Planned

## Goal and user value

Update the planner workflow so newly approved plans use a dedicated `new` plan area with an
explicit folder layout, and so both overall plan progress and individual task progress remain
visible in the planning artifacts as implementation proceeds.

## Scope

- Have the planner create each new plan at
  `docs/copilot_plans/new/<plan-folder>/plan.md`.
- Put the plan's actionable tasks in
  `docs/copilot_plans/new/<plan-folder>/tasks/`.
- Start a newly persisted plan with status `planned` and each task with status `pending`.
- Define plan statuses as `planned`, `in_progress`, `completed`, and `blocked`.
- Define task statuses as `pending`, `in_progress`, `done`, and `blocked`.
- Update the implementation workflow to persist task and plan status changes alongside its session
  todo tracking.
- Keep existing plans under `docs/copilot_plans/features/` discoverable and usable without moving
  or rewriting them.
- Align the shared skill, Copilot/OpenCode profiles, repository guidance, and AI workflow catalog.

## Exclusions

- Do not migrate, rename, or rewrite existing plans or task files.
- Do not change product code or the product roadmap/status.
- Do not remove session todo tracking or change its status values.
- Do not create a second source of truth for planner behavior; shared skill guidance remains
  authoritative.

## Assumptions and decisions

- A feature slug is also the `<plan-folder>` name.
- The new planner output uses lower-case `plan.md`; existing uppercase `PLAN.md` plans remain
  supported in their existing `features/` folders.
- A new approved plan is persisted as `planned`; task statuses start as `pending`.
- The plan becomes `in_progress` when implementation starts, `completed` only after every task is
  `done`, and `blocked` when implementation cannot proceed because a task is blocked. Resuming a
  blocked plan returns it to `in_progress` once the blocker is cleared.
- The implementation orchestrator updates each task file when its session todo status changes, and
  recalculates the overall plan status at task transitions and task completion.
- The overall plan status and individual task statuses are persisted in the Markdown artifacts,
  while the session todo table continues to support execution orchestration.

## Current behavior and source of truth

- `.github/skills/planner/SKILL.md` is the shared source of planner workflow guidance and currently
  writes plans to `docs/copilot_plans/features/<feature-slug>/PLAN.md`.
- `.github/agents/planner.agent.md` and `.opencode/agents/planner.md` both delegate to the shared
  planner skill and repeat the old output location.
- `.github/skills/implement-plan/SKILL.md` currently discovers plans only under
  `docs/copilot_plans/features/`, treats plan and task files as read-only, and directs status
  tracking exclusively to session todos.
- `AGENTS.md` and `docs/ai-workflows.md` also describe the old planner output location.
- Existing feature plans use `PLAN.md` plus numbered task files in a `tasks/` directory. They are
  not to be migrated as part of this change.

## Proposed architecture and data flow

1. The shared planner skill defines the only canonical rules for creating and formatting new plans,
   including the new folder location and initial statuses.
2. The Copilot and OpenCode planner profiles point users to the shared skill and accurately state
   the new output location and status behavior without duplicating implementation details.
3. The implementation skill discovers both the new layout (`new/<slug>/plan.md`) and legacy
   feature layout (`features/<slug>/PLAN.md`), asks the user to select when multiple plans qualify,
   and preserves each plan's existing file layout.
4. At execution start and each task transition, the orchestrator updates the task's persisted
   status and the overall plan status. Session todos remain the execution ledger for the current
   run and must stay consistent with the persisted task status.
5. Repository guidance and the AI workflow catalog describe the new planner destination and the
   implementation workflow's legacy compatibility.

No schema, package, dependency, accounting, or roadmap change is expected.

## Risks and recovery

- **Status drift:** Define exact transition points and terminal criteria. If a persisted status
  conflicts with session todos or task evidence, inspect the task outcome and correct the artifacts
  before continuing; never mark work complete without validation.
- **Legacy plan discovery:** Preserve support for existing `features/` plans and their uppercase
  `PLAN.md` filename. Do not infer completion for legacy plans from absent status metadata.
- **Multiple plan roots:** Ensure selection and ambiguity handling work across both roots; do not
  silently pick one plan when more than one is eligible.
- **Partial implementation:** Mark only the active task `in_progress`; keep unstarted tasks
  `pending`, and set the overall plan to `blocked` if a prerequisite prevents further execution.
- **Guidance drift:** Keep detailed behavior in the shared skill, updating profile and catalog
  summaries only as needed.

## Ordered tasks and dependencies

1. **001 — Define planner output and persisted status contract.** Update the shared planner skill,
   planner profiles, and directly related repository/catalog guidance to establish the new path,
   file names, initial statuses, and plan/task status semantics. This is the contract that the
   implementation workflow must follow.
2. **002 — Persist implementation progress and preserve legacy discovery.** Update the
   implementation skill to discover both plan layouts, update task and plan statuses at defined
   transitions, and retain session todos. This depends on task 001 because it consumes the
   canonical path and status contract.

The tasks are sequential. The implementation workflow cannot correctly update statuses or locate
new plans until task 001 establishes the format and lifecycle.

## Feature acceptance criteria

- New approved plans are written to `docs/copilot_plans/new/<plan-folder>/plan.md`, with tasks in
  `docs/copilot_plans/new/<plan-folder>/tasks/`.
- New plans start with `planned`; all newly created task files start with `pending`.
- The plan and task status vocabularies and their transition/terminal rules are consistently
  defined in the shared workflow guidance.
- Implementation updates persisted task statuses and the overall plan status while retaining
  session todos as execution tracking.
- Existing plans under `docs/copilot_plans/features/` remain discoverable and are not moved or
  rewritten.
- Copilot/OpenCode profiles, `AGENTS.md`, and `docs/ai-workflows.md` no longer present the old
  location as the destination for new plans.
- No product code or roadmap status is changed.
