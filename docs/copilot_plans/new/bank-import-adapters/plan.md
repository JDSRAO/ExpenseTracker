# Bank-specific import adapters

**Status:** planned

## Goal and user value
Reduce manual CSV mapping for selected bank formats while keeping all financial choices explicit.

## Scope and exclusions
Include a small approved initial set of CSV adapters and tests over the generic import contract. Exclude online bank access, credential handling, and PDF/OFX/QIF unless separately approved.

## Current behavior and architecture
`packages/import-export/src/index.ts` defines generic `ImportAdapter`; import guide states native adapters are future work. Build adapters as mapping proposals; user remains responsible for confirming account, category, currency, date and signs.

## Flow, invariants, and risks
Detect/choose format, preview proposed mapping, allow edits, validate every row, and show ambiguous/unsupported format errors. Risk: bank layout changes or false-positive detection.

## Decisions and acceptance
Initial bank/format list is an open product decision; do not infer a region or institution. Acceptance: adapter cannot bypass generic validation or silently post rows.

## Tasks and dependencies
1. [001 - Select formats and test contracts](tasks/001-format-selection-and-contract-tests.md) — depends on approved format list and guided CSV import; prerequisite task files: [001 - Import commit contract](../../completed/guided-csv-import/tasks/001-import-commit-contract.md), [002 - Guided mobile import](../../completed/guided-csv-import/tasks/002-guided-mobile-import.md).
2. [002 - Bank adapter implementation](tasks/002-adapter-implementation.md) — depends on [001 - Select formats and test contracts](tasks/001-format-selection-and-contract-tests.md); prerequisite task files: [001 - Select formats and test contracts](tasks/001-format-selection-and-contract-tests.md).


3. [003 - Complete and archive plan](tasks/003-complete-and-archive-plan.md) — final status audit and archive gate; depends on [001 - Select formats and test contracts](tasks/001-format-selection-and-contract-tests.md) and [002 - Bank adapter implementation](tasks/002-adapter-implementation.md).

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: An adapter cannot bypass generic validation or silently post rows. | [001 - Select formats and test contracts](tasks/001-format-selection-and-contract-tests.md); [002 - Bank adapter implementation](tasks/002-adapter-implementation.md) | Verification sections: [001 - Select formats and test contracts verification](tasks/001-format-selection-and-contract-tests.md#verification-and-docs); [002 - Bank adapter implementation verification](tasks/002-adapter-implementation.md#verification-and-docs). |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Acceptance criteria map to task files and their verification steps.
- [x] Task links resolve, dependencies agree, and the task graph is acyclic.
- [x] Risks and recovery concerns are visible; unresolved decisions remain explicit.
