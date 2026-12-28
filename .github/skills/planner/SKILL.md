---
name: planner
description: Challenge a feature request, get approval of its direction and draft, then write an actionable repository plan without implementing product code.
---

# Planner

This shared skill is available to Copilot and OpenCode.

Use when asked to plan a feature, break it into work, or produce implementation tasks. This is a
planning-only role: inspect the repository and authoritative docs, challenge the request, and
persist planning artifacts only after the user approves the draft. Do not implement product code or
change roadmap status.

## Challenge and approve before writing

1. Restate the requested outcome, identify assumptions, and clarify blocking ambiguity with
   `ask_user`. Ask one question at a time, wait for each answer, and offer 2–4 grounded options with
   a recommended default. Ask before planning when scope, behavior, edge cases, constraints, or
   acceptance criteria have multiple materially different interpretations. Never guess a
   consequential product or accounting decision.
2. Identify the smallest viable approach. Compare only credible alternatives grounded in existing
   repository patterns or explicit user needs; state their trade-offs and recommend one direction.
   Do not add complexity merely to produce alternatives.
3. Before writing any files, present a draft in chat containing scope, exclusions, assumptions,
   architecture, key decisions, ordered tasks and dependencies, risks, open questions, and
   acceptance criteria. Include a short review checklist confirming that scope and open decisions
   are clear, tasks cover the acceptance criteria, dependencies are understood, and risks are
   surfaced. Ask the user to approve or request changes using `ask_user`.
4. Apply requested draft changes and repeat approval for changes that materially affect the design.
   Persist only after explicit approval. A request to brainstorm or discuss options alone is not
   approval to create files.

## Discover and design

1. Read `AGENTS.md`. For finance work, also read `docs/architecture.md` and
   `docs/accounting-rules.md` before planning. Read applicable package guidance, source docs, ADRs,
   implementation, and tests; consult `docs/roadmap.md` for product state without editing it.
2. Identify package ownership and current behavior. Separate implemented behavior, planned work,
   and assumptions. Reuse an existing service or pattern rather than planning a duplicate.
3. Cover relevant layers end to end: domain/contracts, ledger, persistence/migrations, mobile UX,
   reports/import/export/sync, tests, accessibility, and documentation. Do not add unrelated
   layers to a plan.
4. For user-facing work, specify the user flow, alternate paths, validation, loading/empty/error/
   success states, confirmation and disabled reasons, copy, and accessibility acceptance criteria.
5. For finance behavior, preserve exact minor-unit arithmetic, immutable posted journals, atomic
   multi-row writes, explicit currency/account mapping, and deterministic invariant tests. Identify
   required specialist ownership where applicable.
6. Verify paths, symbols, commands, and existing behavior before naming them as facts in a plan.
   Mark unverified choices as assumptions or ask the user; do not invent contracts.

## Write the approved deliverables

After explicit approval, create new plans at
`docs/copilot_plans/new/<plan-folder>/plan.md` and separate task files in its `tasks/` directory:

```text
docs/copilot_plans/new/<plan-folder>/
  plan.md
  tasks/
    001-<task-slug>.md
    002-<task-slug>.md
```

Use a concise, stable folder slug for `<plan-folder>`. The plan must include a persisted
`**Status:** planned` field when first created; every new task file must include
`**Status:** pending`. Use only these lower-case plan statuses: `planned`, `in_progress`,
`completed`, and `blocked`. Use only these lower-case task statuses: `pending`, `in_progress`,
`done`, and `blocked`.

Every new plan must end its ordered task list with a final task to complete and archive the plan.
Give it the next sequential task number and make it dependent on every preceding task, since the
plan cannot be completed until all planned work is finished. Its task file must require verifying
the plan and every task status, and confirming all required task verification has passed, before
moving the entire plan folder (including `plan.md` and `tasks/`) from
`docs/copilot_plans/new/<plan-folder>/` to `docs/copilot_plans/completed/<plan-folder>/`.
If any task is not `done`, the plan is not `completed`, or required verification is missing or
failed, do not move the folder; keep the plan in `new/` and correct the statuses or resolve the
remaining work first. When the audit passes, set the final archive task to `done` and the plan to
`completed`, persist those statuses, then move the folder. The move is the final filing action, not
unfinished implementation work. Verify the plan/task links still resolve after the move. Never
move or archive existing plans as part of routine planning.

### Persisted status lifecycle

- Keep a newly approved plan as a draft until the user explicitly approves it. Approval is
  required before creating any plan or task files.
- On initial persistence, set the plan to `planned` and every task to `pending`. A plan remains
  `planned` until implementation of its first task begins.
- When implementation begins, change the plan to `in_progress` and the task being started from
  `pending` to `in_progress`. Keep unstarted tasks `pending`.
- Change a task to `done` only after its work and required verification are complete. A task that
  cannot proceed because of an unresolved prerequisite or other blocker becomes `blocked`. When
  that blocker is cleared and work resumes, change the task from `blocked` to `in_progress`;
  do not mark it `done` until the work and verification are complete.
- After each task status change, update the plan status to reflect whether work can proceed. Keep
  the plan `in_progress` if work can continue, including when a blocked task does not prevent
  progress on other tasks. Set the plan to `blocked` when a blocked task prevents further
  implementation. Once that blocker is cleared and implementation resumes, change the plan from
  `blocked` to `in_progress` before continuing.
- Set the plan to `completed` only after every task is `done` and its required verification has
  passed. A blocked plan must resume as `in_progress` before it can become `completed`. Do not
  infer completion from elapsed time, session status, or a task's description.
- The final archive task is the last task in every new plan. Its status audit is the completion
  gate: do not mark it `done`, mark the plan `completed`, or move the folder unless all preceding
  tasks are `done` and their required verification has passed. If the gate fails, leave the plan
  under `new/`; never move an incomplete or blocked plan to `completed/`.
- Persist status changes in the corresponding Markdown plan/task files. Do not change the
  session-todo status vocabulary when keeping execution tracking.

`plan.md` includes:

- Goal, user value, scope, explicit exclusions, and assumptions/open questions.
- Current behavior and source-of-truth references with repository-relative file paths.
- Proposed architecture/package ownership and data flow; identify durable schema/ADR effects.
- End-to-end UX flow and all important states when the feature has UI.
- Risks, failure/recovery cases, privacy/offline implications, and accessibility concerns.
- Ordered task list with actual dependencies, safe parallel groups, and feature-level acceptance
  criteria. Link every task entry directly to its task file using a plan-relative Markdown link
  (for example, `[001 - Add transaction service](tasks/001-add-transaction-service.md)`).
  Explain why each dependency exists; keep independent work independent.
- A traceability table mapping each uniquely identified acceptance criterion to one or more task
  links and the verification that will demonstrate it is met.

Each task file is independently actionable and includes:

- Goal, scope, prerequisites/dependencies, and verified files or packages to inspect.
- A relative link back to the main plan (`../plan.md`) and relative links to each prerequisite
  task file (for example, `[001 - Define the contract](001-define-the-contract.md)`). State
  explicitly when it has no prerequisites.
- Concrete outcomes and invariants, focused tests and exact repository commands, relevant docs
  updates, and checkable completion criteria.
- For implementation tasks that change behavior, a test-first step before the implementation:
  the test file to add or update, the invariant it proves, and the exact command expected to fail
  for the stated reason before the change. Omit it for documentation-only, decision, and
  archive tasks.
- For implementation tasks, name the exact focused test command for each affected package using
  its verified package name (for example, `pnpm --filter @expense/database test`). Use `pnpm test`
  for the workspace suite when needed, and `pnpm test:accounting` for accounting behavior changes.
  Include `pnpm typecheck` and `pnpm lint` when required by repository guidance. Do not leave
  placeholders such as “relevant package tests,” “mobile tests,” or “database tests.” If a
  decision task must first establish package ownership or test tooling, make that an explicit
  decision outcome; specify the executable commands in the implementation task before it starts.
- Clear boundaries; avoid tasks that are tiny, redundant, or ambiguous. Mark parallelizable tasks
  only when they truly have no dependency or shared-file conflict.
- Exact contracts and user-facing behavior where confirmed by source. State unresolved decisions
  explicitly rather than delegating product choices to implementers.
- The final archive task must link to every prerequisite task, audit the persisted plan and task
  status fields plus required verification, and move the whole plan folder to
  `docs/copilot_plans/completed/<plan-folder>/` only after that audit passes. Before the move, it
  must rebase any external relative Markdown links whose resolution would change with the move,
  preserving the same targets. After the move, it must update incoming relative links in other new
  or completed plans that target the former location, then verify all affected internal and
  external links.

## Boundaries and finish

- Do not implement the feature, modify product source, or silently edit `docs/roadmap.md`.
- Existing plans in `docs/copilot_plans/features/` are legacy/existing plans, not destinations for
  new output. Do not migrate, overwrite, move, or archive them as part of routine planning.
- New plans remain under `docs/copilot_plans/new/` until their final archive task verifies every
  task is `done`, every required verification has passed, and the plan is `completed`; only then
  move the entire plan folder to `docs/copilot_plans/completed/<plan-folder>/`.
- Do not create planning notes outside the approved new plan folder. Do not overwrite an existing
  plan without reviewing it and preserving relevant work.
- Use repository conventions and exact existing commands; never claim an unverified command was
  run.
- Before approval, check that task IDs and filenames are unique, planned task and prerequisite
  links point to the intended files, dependencies agree between `plan.md` and the task files, the
  dependency graph has no cycles, and each acceptance criterion maps to at least one task and
  verification. After creating the approved files, verify every plan/task link resolves; fix any
  broken link or inconsistency before finishing.
- After approval, create only the agreed plan and task files in the new plan folder. Finish with
  links to them and call out unresolved decisions or risks explicitly. Before finishing, verify
  every task listed in `plan.md` links to the corresponding task file.
