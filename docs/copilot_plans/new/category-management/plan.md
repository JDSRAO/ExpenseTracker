# Category management

**Status:** in_progress

## Goal and user value
Allow people to manage income and expense categories, including a safe parent/child hierarchy.

## Scope and exclusions
Include category list/create/edit/archive, type selection, hierarchy, default categories, and accessible color/icon choices. Exclude report redesign and bulk category migration.

## Current behavior and architecture
Category CRUD is exposed by `packages/database/src/types.ts`; `packages/domain/src/models.ts` defines category type and parent fields. No mobile category-management screen is present. Use domain validation, SQLite repository operations, and existing mobile UI components.

## Flow, invariants, and risks
Validate required names, parent type, and reparenting cycles before saving. Handle empty/loading/error states and safe archive confirmation. Existing transaction history must remain interpretable after archival. Risk: changing type or hierarchy can invalidate historical presentation.

## Decisions and acceptance
Preserve seeded defaults as editable records. Do not infer or change a transaction's category. Acceptance: hierarchy is cycle-free, income/expense categories remain distinct, and archived categories remain visible in history.

## Tasks and dependencies
1. [001 - Category lifecycle](tasks/001-category-lifecycle.md) — independent; prerequisite task files: none (independent of other planned tasks); any external approval or policy gate remains as stated.
2. [002 - Hierarchy validation](tasks/002-hierarchy-validation-and-verification.md) — depends on [001 - Category lifecycle](tasks/001-category-lifecycle.md); prerequisite task files: [001 - Category lifecycle](tasks/001-category-lifecycle.md).


3. [003 - Complete and archive plan](tasks/003-complete-and-archive-plan.md) — final status audit and archive gate; depends on [001 - Category lifecycle](tasks/001-category-lifecycle.md) and [002 - Hierarchy validation](tasks/002-hierarchy-validation-and-verification.md).

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Hierarchy is cycle-free, income/expense categories remain distinct, and archived categories remain visible in history. | [001 - Category lifecycle](tasks/001-category-lifecycle.md); [002 - Hierarchy validation](tasks/002-hierarchy-validation-and-verification.md) | Verification sections: [001 - Category lifecycle verification](tasks/001-category-lifecycle.md#verification-and-docs); [002 - Hierarchy validation verification](tasks/002-hierarchy-validation-and-verification.md#verification-and-docs). |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Acceptance criteria map to task files and their verification steps.
- [x] Task links resolve, dependencies agree, and the task graph is acyclic.
- [x] Risks and recovery concerns are visible; unresolved decisions remain explicit.
