# AI skills and agents

This repository keeps task guidance in `.github/skills/`, Copilot's native workspace skill
location. OpenCode loads the same skills through the `skills` source configured in `opencode.json`.
The matching OpenCode agents are in `.opencode/agents/`; Copilot agent profiles are in
`.github/agents/`. Detailed guidance has one source of truth.

To invoke an agent, select its name in the harness or ask the primary agent to delegate to it.
For OpenCode, the task-specific agent loads the skill with the same ID. Copilot agent profiles
declare the matching skill ID to load when selected.

| Skill / agent                    | Use for                                                                                                     |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `planner`                        | Challenge and plan a feature, then write approved plans and actionable task files.                           |
| `implement-plan`                 | Implement one feature plan sequentially, delegate to repository specialists, and validate/report each task. |
| `accounting-feature-engineer`    | Implement or change ledger-affecting behavior safely.                                                       |
| `sqlite-migration-restore`       | Design or review SQLite migrations, backups, and restores.                                                  |
| `csv-import-workflow`            | Build or change CSV import, mapping, retry, and audit behavior.                                             |
| `ledger-report-author`           | Define or implement ledger-derived reports and exports.                                                     |
| `offline-sync-contract-reviewer` | Design or review offline-first sync contracts and conflict semantics.                                       |
| `finance-ux-planner`             | Design financial workflows, screens, and their UI states before implementation.                             |
| `react-native-ui-implementer`    | Implement Expo/React Native screens using repository services and shared UI.                                |
| `mobile-accessibility-reviewer`  | Review mobile screen accessibility and interaction behavior.                                                |
| `app-strategy-reviewer`          | Challenge product requirements, identify gaps, and propose grounded app alternatives.                         |
| `ui-ux-reviewer`                 | Review complete mobile workflows for usability, visual clarity, resilience, accessibility, and financial trust. |

## Interview behavior

Some agents ask the user before proceeding when a consequential decision is unresolved. Their
skills follow the same rules: explore the repository and docs first, ask one question at a time,
offer 2–4 grounded options with a recommended default, wait for each answer, and stop once the
decisions are resolved or the user declines. Copilot uses `ask_user`; OpenCode uses `question`.

| Skill                            | When it asks                                                                                       |
| -------------------------------- | -------------------------------------------------------------------------------------------------- |
| `planner`                        | Blocking scope or behavior ambiguity, and approval of the draft before any plan files are written. |
| `app-strategy-reviewer`          | Product decisions that change user behavior, accounting treatment, or architecture.                |
| `finance-ux-planner`             | Flow decisions that change money presentation, confirmation, or recovery.                          |
| `offline-sync-contract-reviewer` | Retry, ordering, bootstrap, rejection, or conflict rules that change financial outcomes.           |
| `ledger-report-author`           | Report parameters that change reported numbers, such as basis, currency, or sign convention.       |
| `accounting-feature-engineer`    | Missing or ambiguous accounting rules needed before implementing a change.                         |
| `ui-ux-reviewer`                 | Review scope before starting, and at most one intent question before the report. Never mid-review. |

Agents never decide accounting treatment, currency mapping, exchange rates, or user consent on the
user's behalf.

## Feature planning output

The planner is planning-only. It challenges the requested approach, presents a draft for approval,
and creates new plans only after explicit approval:

```text
docs/copilot_plans/new/<plan-folder>/
  plan.md
  tasks/
    001-<task-slug>.md
    002-<task-slug>.md
```

New plans start with status `planned`; their tasks start with status `pending`. The shared `planner`
skill defines the plan and task status vocabularies and lifecycle. `plan.md` describes scope,
assumptions, package ownership, UX, architecture, risks, dependencies, and acceptance criteria.
Its ordered task list links each task directly to the corresponding task file with a relative
Markdown link, and each task file links back to `plan.md` and to its prerequisite task files. A
traceability table maps each acceptance criterion to the task(s) and verification that cover it.
Before approval, the planner checks unique task identifiers, planned link targets, consistent
dependencies, an acyclic dependency graph, and acceptance-criteria coverage. After creating the
approved files, it verifies that all links resolve. Before requesting approval, it also provides a
concise checklist of scope clarity, task coverage, dependencies, and risks.
Each task file is independently actionable and records prerequisites, likely areas to inspect,
verification, and completion criteria. The planner marks safe parallel work explicitly, avoids
unnecessarily small tasks, and does not change product code or roadmap status.

Existing plans under `docs/copilot_plans/features/` are legacy plans and remain usable in their
existing locations; they are not destinations for new plans.

After reviewing a new or legacy plan, use `implement-plan` to execute its tasks one at a time. The
implementer validates links, dependency consistency, and acceptance-criteria traceability for new
plans; checks external prerequisites without silently expanding scope; synchronizes persisted
plan/task statuses with session todos; keeps other planning content read-only; and reports
validation and blockers per task. The planner creates the final archive task but does not execute
it. The implementer moves a new plan to `docs/copilot_plans/completed/` only by completing that
task's status and verification gate, rebasing destination-sensitive external links, updating
incoming links to the old location, and verifying affected links after the move. Legacy plans stay
in their existing locations; neither role changes roadmap status.

Before a task is marked `done`, the implementer performs a directly related documentation audit.
README/package README, report/export guides, architecture/ADR, schema/data-dictionary,
accounting-rule, and roadmap surfaces must be updated when behavior or assumptions changed, or
explicitly reported as unaffected. The audit repeats across the final plan before completion.
