---
name: implement-plan
description: Implement a feature plan task by task using repository specialists, with supervised delegation and validation.
disable-model-invocation: true
user-invocable: true
---

# Implement Plan

## Objective

Implement the tasks in one plan from either
`docs/copilot_plans/new/<slug>/plan.md` or
`docs/copilot_plans/features/<slug>/PLAN.md`. Treat the plan and its task files as the source of
truth. Implement every task in order, use a suitable repository specialist when available,
validate each task before continuing, and report each task's outcome.

The primary agent running this skill is the **orchestrator**. It owns task selection, dependencies,
status, supervision, validation, and the final report. Delegated agents are workers; the
orchestrator remains accountable for every result.

## 1. Locate and establish the baseline

1. Find eligible plans in both `docs/copilot_plans/new/<slug>/` (a `plan.md` and `tasks/`) and
   `docs/copilot_plans/features/<slug>/` (a `PLAN.md` and `tasks/`). If the user names a path,
   resolve that exact plan; if they name a slug, match it across both roots.
2. If multiple eligible plans remain, including same-slug plans across roots, ask the user which
   one to implement. Do not guess.
3. Do not treat `docs/copilot_plans/new/MVP.MD` as an implementation plan; it is the product
   request and roadmap source.
4. Do not implement a plan explicitly marked completed or archived. A legacy plan with no status
   metadata is not thereby complete; initialize its status as `planned` and proceed through the
   same lifecycle. Do not move a plan outside its final archive task; for a new plan, that task
   moves the whole plan folder only after its completion gate passes. Before the move, rebase any
   external relative Markdown links that would otherwise break, preserving their targets. After
   the move, update incoming relative links in other new/completed plans that still target the
   old location. Keep legacy feature plans in their existing root.
5. Read the selected plan (`plan.md` or `PLAN.md`) in full, then every `tasks/NN-*.md` in ascending
   order. Confirm that each task is represented and its dependencies are understandable before
   starting.
6. Read `AGENTS.md` and the relevant authoritative instructions. For finance work, read
   `docs/architecture.md` and `docs/accounting-rules.md` before implementation. Read the owning
   package's instructions and task-relevant code/tests as needed.
7. Record the baseline with `rtk git status --short`. Preserve pre-existing changes. Do not
   overwrite, revert, or claim unrelated changes.

If the plan conflicts with repository rules, durable accounting assumptions, or itself, investigate
the relevant source first. If the conflict remains unresolved, stop and ask the user before editing.

For plans under `docs/copilot_plans/new/`, complete a read-only preflight before changing status or
starting implementation:

- Confirm every task listed in the plan links to exactly one existing task file, each task links
  back to the selected plan, and every prerequisite-task link resolves.
- Compare prerequisite links in the plan and task files; confirm task identifiers are unique and
  the combined dependency graph has no cycles.
- Confirm each acceptance criterion maps to task file(s) and their verification sections, and
  review the plan's checklist for unresolved gaps.
- Treat linked tasks in other plans as external prerequisites, not as extra deliverables in the
  selected plan. Read their persisted statuses. If an external prerequisite is not `done`, ask
  whether to switch to that plan or leave the dependent task blocked; do not silently expand scope
  or proceed as if the dependency were satisfied.

If links, dependencies, or acceptance-criteria mappings are missing or inconsistent, stop and ask
the user how to resolve them before editing plan/task status or product files. Legacy plans under
`docs/copilot_plans/features/` may not use this metadata; derive their dependencies from the plan
and task content without rewriting planning content.

## 2. Track persisted status, tasks, and dependencies

- Keep status in both the selected plan/task artifacts and session state. Plan statuses are
  `planned`, `in_progress`, `completed`, and `blocked`; task and corresponding todo statuses are
  `pending`, `in_progress`, `done`, and `blocked`. Preserve existing status metadata; when it is
  absent, add only the required status field. Initialize tasks as `pending` and the plan as
  `planned` unless an explicit status already exists. Never infer `completed` from missing
  metadata.
- Add each task in the selected plan to the session `todos` table and use the existing `todo_deps`
  table for dependencies between those tasks; insert all referenced todos before inserting
  dependency rows. Do not add external-plan tasks to the selected plan's todos. A completed
  external prerequisite is satisfied from its task-file status; an incomplete one remains a
  blocker until the user chooses the upstream plan or the prerequisite is completed separately.
  At every status transition, persist the same task status in its artifact and session todo.
- Before implementation begins, set the plan and the task being started to `in_progress` in their
  artifacts and set the matching todo to `in_progress`. Keep the plan `planned` until implementation
  begins.
- Set a task to `done` in both places only after its implementation and required validation pass.
  For an unrecoverable blocker, set it to `blocked` in both places and explain the reason in the
  task report and the task artifact.
- After each task status change, recalculate the plan status and persist it: use `completed` only
  when every task is `done` and validated; use `blocked` only when blocked work means the plan
  cannot proceed; otherwise use `in_progress` once implementation has begun. If independent
  eligible tasks can continue, a blocked task alone does not block the plan. When blocked work
  resumes, set that task and the plan to `in_progress` before continuing, and synchronize its todo.
- Limit edits to status metadata and, for a blocked task, its blocker explanation. All other plan
  and task content remains read-only during implementation, except mechanical rebasing of external
  relative Markdown links and updating incoming links required by the final archive task. Preserve
  link text and target; do not expand feature scope.
- Implement tasks strictly one at a time in ascending plan order. A task may start only after all
  its in-plan dependencies are `done` and its external task-file prerequisites are `done`. Do not
  run independent tasks in parallel.
- Pass completed dependency outcomes and relevant implementation details to later workers.

## 3. Choose and announce the worker

Choose the best matching repository profile and verify it exists before dispatching:

| Task area                                                                    | Worker                                                               |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Ledger, domain, validation, transactions, budgets, or other finance behavior | `Accounting Feature Engineer`                                        |
| SQLite schema/migrations, backup, or restore                                 | `SQLite Migration and Restore`                                       |
| CSV import, mapping, duplicate handling, retry, or audit                     | `CSV Import Workflow`                                                |
| Ledger-derived reports or export adapters                                    | `Ledger Report Author`                                               |
| Expo/React Native screens or UI components                                   | `React Native UI Implementer`                                        |
| Finance workflow design only                                                 | `Finance UX Planner` (planning, not implementation)                  |
| Accessibility review only                                                    | `Mobile Accessibility Reviewer` (review, not implementation)         |
| Sync contract design/review only                                             | `Offline Sync Contract Reviewer` (design/review, not implementation) |

Use the owning implementation specialist for code tasks. For work with no matching implementation
profile, use the built-in `general-purpose` worker and state why no repository specialist fits.
Review-only or planning-only agents must not be assigned implementation work they are not equipped
to perform.

Before each worker launch, tell the user:

**Task:** task number, name, and one-line goal  
**Agent:** selected worker  
**Reason:** why its profile fits  
**Scope:** expected packages/files

Give the worker the task file, its linked acceptance criterion/criteria, relevant paths and
repository rules, completed in-plan and external dependency outcomes, expected file scope, and the
narrow validation command. Ask it to preserve unrelated work and report changed files, validation
results, and remaining concerns.

## 4. Delegate and supervise

- Launch exactly one task worker at a time with the `task` tool in `mode: "background"`. Keep its
  `agent_id`.
- After launch, tell the user the task, worker, `agent_id`, and that the next supervision check will
  be in about 1–3 minutes.
- Check with `read_agent` using `wait: true` and a 60–180 second timeout. Between checks, do only
  independent, read-only orchestration work; do not start another task or edit files the worker may
  be editing.
- At each check, record the worker status, whether there is new output, and whether `rtk git status
--short` shows new task-related changes. Tell the user when there is a new result or a silent
  check; include the number of consecutive silent checks.
- Treat the worker as unresponsive if it fails or is cancelled, returns idle before finishing, or
  has three consecutive checks with no new output and no task-related file changes.
- On the first unresponsive determination, send one `write_agent` nudge stating what is missing and
  requesting a status, next step, and confirmation that it is not editing if it has stopped.
  Tell the user that the nudge was sent and why. Check once or twice more at sensible intervals.
- Never edit while a worker may still be active. Take over only after it has failed/cancelled or
  confirmed it has stopped editing. If it remains active without confirming that it has stopped,
  leave the task blocked and ask the user how to proceed; do not risk concurrent edits.
- For a takeover, tell the user the evidence, what partial work exists, and what you will complete.
  Inspect only the task-relevant changes against the baseline, retain correct partial work, and
  finish without relaunching another worker for the same task.
- When a worker finishes normally, tell the user its terminal status and one-line result.

## 5. Review and validate each task

After a worker finishes or a takeover is complete:

1. Inspect the task-relevant diff and changed files. Check against the task acceptance criteria,
   plan architecture, package boundaries, and baseline work. Do not accept unrelated edits.
2. Run the narrowest relevant repository test/build/typecheck/lint command specified by the task or
   owning package. Do not claim checks that were not run.
3. For any accounting, transfer, refund, card, import, budget, or migration behavior change, run
   `pnpm test:accounting` and require deterministic invariant coverage.
4. Follow repository validation guidance, including `pnpm typecheck` and `pnpm lint` for the
   affected workspace when appropriate. Keep checks narrow; run broader checks if required by the
   task or if targeted results indicate a problem.
5. Fix failures caused by the task before marking it done. If a failure is pre-existing or cannot
   safely be resolved within scope, report the exact evidence and mark the task blocked.
6. Before marking a task done, perform a direct documentation audit for the changed behavior.
   Identify and update every directly related document, not only files named in the task:
   - README and package README files when the user-facing workflow or commands change;
   - user/export/report guides when reports, filters, exports, or presentation semantics change;
   - architecture/ADR files when package boundaries or durable design assumptions change;
   - schema guides and data dictionaries for additive or migrated data entities;
   - accounting rules and roadmap artifacts only when repository rules require it.
   Do not update roadmap status, roadmap content, or unrelated documentation by default. Record the
   documentation files reviewed and the result of the audit in the task report. If a changed
   behavior has no directly related documentation, state that explicitly rather than silently
   skipping the audit.
   In plan/task files, change only status metadata
   and a blocked task's required blocker explanation, except for mechanical link maintenance
   required by a new plan's final archive task: rebase outgoing external links in the selected
   folder and update incoming links in other new/completed plans that target its former location.
   Preserve link text and target; do not otherwise change planning content or expand feature scope.
7. For plans with acceptance-criteria traceability, record evidence against the criteria covered
   by the completed task. A criterion spanning multiple tasks is satisfied only after every linked
   task is `done` and its required verification has passed.

Before these changes, stop and ask the user for approval: a durable schema/migration change, a new
dependency, or a breaking public contract change. Follow the established migration, compatibility,
and data-preservation rules after approval. Never reset, recreate, or silently discard a database.

After each task, report:

- **Task** and **Agent**
- **Supervision:** checks, nudges, and any takeover with its reason
- **Summary** and **Files**
- **Validation:** exact commands and pass/fail results
- **Status:** done, blocked, or failed
- **Open issues**

Only then set the todo status and move to the next eligible task.

## 6. Failure and blocker handling

- A stalled worker is handled through the supervision and takeover process, not by repeatedly
  relaunching it.
- Retry a failed validation at most twice, and only after identifying the cause and changing the
  approach.
- Do not silently skip, merge, or reorder planned tasks. If a task is blocked, mark its dependent
  tasks blocked with the blocker named; continue only with independent tasks if doing so preserves
  the plan's required order and outcomes.
- Do not report partial work as complete. Keep evidence for failures in the task report.

## 7. Final verification and summary

When all tasks have a terminal status:

1. Re-run the relevant validation commands for all changed areas, including accounting checks where
   applicable.
   For new plans, confirm all acceptance criteria have evidence from their mapped tasks and that
   every external prerequisite used by completed work was already `done`.
2. Repeat the documentation audit across the full plan. Confirm that README/package README,
   report/export guides, architecture/ADR, schema/data-dictionary, accounting-rules, and roadmap
   surfaces were either updated with the final behavior or explicitly recorded as unaffected.
3. Compare the final task-related changes with the recorded baseline using `rtk git status
--short` and targeted `rtk git diff` inspection. Preserve and identify pre-existing changes.
4. Report counts and task names by status; each task's worker, supervision, and takeover/nudge
   history; key files; exact validation results; and remaining blockers or risks.
5. If every task passes, report the plan complete. For a plan under `docs/copilot_plans/new/`,
   execute its final archive task: confirm every preceding task is `done` and verified; rebase
   external relative Markdown links in the selected folder so they still resolve to the same files
   from the completed location; set the final task to `done` and the plan to `completed`; move the
   entire plan folder to `docs/copilot_plans/completed/<slug>/`; update incoming relative links in
   other new/completed plans from the former location to the new one; then verify every affected
   internal and external link. The move is allowed only through this final task and only after its
   gate passes. Keep legacy plans under `docs/copilot_plans/features/` in place. Do not change
   roadmap status.

Never claim success without evidence from an executed check.
