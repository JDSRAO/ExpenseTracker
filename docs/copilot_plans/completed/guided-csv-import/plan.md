# Guided CSV import

**Status:** completed

## Goal and user value
Import local transaction files with explicit mappings, visible row outcomes, and safe retry.

## Scope and exclusions
Include local file selection, encoding/delimiter, preview, column/date/number mapping, account/category mapping, duplicates, validation, confirmation, audit and import summary. Exclude bank-specific adapters and non-CSV formats.

## Current behavior and architecture
`packages/import-export/src/index.ts` already parses and validates CSV and defines retry-safe batches/`ImportAdapter`; there is no mobile import flow or complete import-to-ledger repository command. Use the existing contracts and database transaction boundary.

## Flow, invariants, and risks
Select locally, map explicitly, preview all rows, review errors/duplicates, confirm valid rows, then show imported/skipped results. Never infer account/currency or silently drop a row. Risk: long imports and crash/retry consistency.

## Decisions and acceptance
Use atomic or idempotent bounded batches as the existing contract permits; keep stable batch/source-row IDs and audit. Acceptance: every input row has an explicit outcome and retries do not duplicate journals.

## Tasks and dependencies
1. [001 - Import commit contract](tasks/001-import-commit-contract.md) — depends on account/category mapping availability; prerequisite task files: [001 - Account lifecycle](../../completed/account-management/tasks/001-account-lifecycle.md), [001 - Category lifecycle](../../completed/category-management/tasks/001-category-lifecycle.md).
2. [002 - Guided mobile import](tasks/002-guided-mobile-import.md) — depends on [001 - Import commit contract](tasks/001-import-commit-contract.md); prerequisite task files: [001 - Import commit contract](tasks/001-import-commit-contract.md).


3. [003 - Complete and archive plan](tasks/003-complete-and-archive-plan.md) — final status audit and archive gate; depends on [001 - Import commit contract](tasks/001-import-commit-contract.md) and [002 - Guided mobile import](tasks/002-guided-mobile-import.md).

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Every input row has an explicit outcome and retries do not duplicate journals. | [001 - Import commit contract](tasks/001-import-commit-contract.md); [002 - Guided mobile import](tasks/002-guided-mobile-import.md) | Verification sections: [001 - Import commit contract verification](tasks/001-import-commit-contract.md#verification-and-docs); [002 - Guided mobile import verification](tasks/002-guided-mobile-import.md#verification-and-docs). |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Acceptance criteria map to task files and their verification steps.
- [x] Task links resolve, dependencies agree, and the task graph is acyclic.
- [x] Risks and recovery concerns are visible; unresolved decisions remain explicit.
