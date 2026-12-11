# Category management

**Status:** planned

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
1. `001-category-lifecycle` — independent.
2. `002-hierarchy-validation-and-verification` — depends on task 1.

