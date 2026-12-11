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
| `planner`                         | Challenge and plan a feature, then write approved plans and actionable task files.                           |
| `implement-plan`                 | Implement one feature plan sequentially, delegate to repository specialists, and validate/report each task. |
| `accounting-feature-engineer`    | Implement or change ledger-affecting behavior safely.                                                       |
| `sqlite-migration-restore`       | Design or review SQLite migrations, backups, and restores.                                                  |
| `csv-import-workflow`            | Build or change CSV import, mapping, retry, and audit behavior.                                             |
| `ledger-report-author`           | Define or implement ledger-derived reports and exports.                                                     |
| `offline-sync-contract-reviewer` | Design or review offline-first sync contracts and conflict semantics.                                       |
| `finance-ux-planner`             | Design financial workflows, screens, and their UI states before implementation.                             |
| `react-native-ui-implementer`    | Implement Expo/React Native screens using repository services and shared UI.                                |
| `mobile-accessibility-reviewer`  | Review mobile screen accessibility and interaction behavior.                                                |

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
Each task file is independently actionable and records prerequisites, likely areas to inspect,
verification, and completion criteria. The planner marks safe parallel work explicitly, avoids
unnecessarily small tasks, and does not change product code or roadmap status.

Existing plans under `docs/copilot_plans/features/` are legacy plans and remain usable in their
existing locations; they are not destinations for new plans.

After reviewing a new or legacy plan, use `implement-plan` to execute its tasks one at a time. The
implementer synchronizes persisted plan/task statuses with session todos, keeps other planning
content read-only, and reports validation and blockers per task. The planner does not archive plans
or change roadmap status.
