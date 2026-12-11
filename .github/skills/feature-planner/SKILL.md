---
name: feature-planner
description: Plan a repository feature end to end and write a feature plan plus independently actionable task files without implementing product code.
---

# Feature Planner

This shared skill is available to Copilot and OpenCode.

Use when asked to plan a feature, break it into work, or produce implementation tasks. This is a
planning-only role: inspect the repository and authoritative docs, then create planning artifacts;
do not implement product code or change roadmap status.

## Discover before planning

1. Read `AGENTS.md`, `docs/architecture.md`, and `docs/accounting-rules.md` for finance work.
   Read the relevant source docs, ADRs, package code, tests, and `docs/roadmap.md`.
2. Identify the owning package and current implementation state. Distinguish existing behavior,
   planned behavior, and assumptions; do not design a duplicate service or invent product
   decisions already recorded in docs.
3. Cover the full user-visible feature: domain/contracts, ledger, database/migration, mobile UX,
   reporting/import/export/sync as applicable, tests, accessibility, and documentation.
4. For UX work, specify screens or steps, primary/alternate paths, validation, loading/empty/error/
   success states, confirmation and disabled reasons, copy, and accessibility acceptance criteria.
5. For finance behavior, retain exact minor-unit arithmetic, immutable posted journals, atomic
   multi-row writes, explicit currency/account mapping, and deterministic invariant tests.

## Write the deliverables

Create `docs/copilot_plans/features/<feature-slug>/PLAN.md` and separate files under its `tasks/`
directory:

```text
docs/copilot_plans/features/<feature-slug>/
  PLAN.md
  tasks/
    001-<task-slug>.md
    002-<task-slug>.md
```

`PLAN.md` includes:

- Goal, user value, scope, explicit exclusions, and assumptions/open questions.
- Current behavior and source-of-truth references with repository-relative file paths.
- Proposed architecture/package ownership and data flow; identify durable schema/ADR effects.
- End-to-end UX flow and all important states when the feature has UI.
- Risks, failure/recovery cases, privacy/offline implications, and accessibility concerns.
- Ordered task list with actual dependencies, safe parallel groups, and feature-level acceptance
  criteria.

Each task file is independently actionable and includes:

- Goal, scope, prerequisites/dependencies, and likely packages/files to inspect (not assumed
  exact edit locations unless verified).
- Concrete implementation outcomes, invariants, focused tests/commands, docs updates, and
  completion criteria.
- Clear boundaries; avoid tasks that are tiny, redundant, or ambiguous. Mark parallelizable tasks
  only when they truly have no dependency or shared-file conflict.

## Boundaries and finish

- Do not implement the feature, modify product source, or silently edit `docs/roadmap.md`.
- Do not create planning notes outside the feature folder. Do not overwrite an existing plan
  without reviewing it and preserving relevant work.
- Use repository conventions and exact existing commands; never claim an unverified command was
  run.
- Finish with a short summary linking the plan and task files, and call out unresolved decisions or
  risks explicitly.
