# Subcategory management

**Status:** completed

## Goal and user value

Add a two-level category hierarchy where exact leaf categories are selected for transactions and
standalone categories remain valid leaves. Parent categories organize and aggregate descendant
leaves in reports and budgets without creating or changing journal postings.

## Scope

- Enforce one parent level: a category is a depth-1 standalone or parent, or a depth-2 child/leaf.
- Keep exact transaction category IDs as immutable historical references.
- Prevent a parent with active children from being selected as a transaction target.
- Preserve standalone and parentless categories as selectable leaves.
- Add the approved default expense hierarchy and standalone leaves.
- Show grouped hierarchy in category management and full leaf paths in transaction entry.
- Apply exact-leaf selection to entry, splits, card purchases, fees, repeats, recurring templates,
  corrections/refunds, filters, imports, reports, exports, and budgets.
- Preserve exact integer minor-unit amounts and immutable journal behavior.

## Explicit exclusions

- Unlimited hierarchy depth.
- Selecting a parent directly for a transaction once it has active children.
- Live beta-data migration or historical transaction/category rewrites.
- Tags or a separate tagging system.
- New ledger account types or posting rules.
- UI-side currency, accounting, or parent-roll-up calculations.

## Assumptions

- A new category defaults to standalone.
- A user can explicitly create a subcategory under an eligible level-1 parent.
- Parent roll-ups and budget scope are derived domain/reporting behavior.
- Reparenting or archiving does not move or relabel historical transactions.
- The beta seed data may be replaced by the approved preset.

## Current behavior and source of truth

- `Category` already has `parentId` in
  [packages/domain/src/models.ts](../../../../packages/domain/src/models.ts).
- The database permits arbitrary parent chains and tests grandchild hierarchy in
  [packages/database/src/repository.ts](../../../../packages/database/src/repository.ts) and
  [packages/database/src/__tests__/repository.test.ts](../../../../packages/database/src/__tests__/repository.test.ts).
- Categories currently expose a flat parent dropdown in
  [apps/mobile/src/screens/CategoriesScreen.tsx](../../../../apps/mobile/src/screens/CategoriesScreen.tsx).
- Mobile entry options expose flat category IDs/names in
  [apps/mobile/src/data/types.ts](../../../../apps/mobile/src/data/types.ts) and
  [apps/mobile/src/data/sqliteRepository.ts](../../../../apps/mobile/src/data/sqliteRepository.ts).
- Budgets already store an optional exact `categoryId`; parent roll-up must be derived rather than
  copied into mutable totals.
- Category report aggregation is in
  [packages/reporting/src/index.ts](../../../../packages/reporting/src/index.ts).

## Proposed architecture

1. Domain/validation owns depth and eligible-leaf contracts.
2. SQLite repository owns persistence and invariant enforcement.
3. Ledger/reporting owns parent roll-up and budget descendant scope.
4. Mobile owns hierarchy presentation and exact-leaf selection; it consumes domain/repository results.
5. Import/export/backup preserve stable category IDs and parent links; they do not infer categories.

Existing `parent_id` remains sufficient for hierarchy persistence. A migration is only required if
shared presentation metadata or indexes need durable columns; implementation should prefer the
existing payload and parent relation and append an additive migration if a durable schema change is
actually necessary.

## Default expense hierarchy

- Bills: Phone, Internet, Electricity, Gas
- Groceries: Milk, Eggs, Vegetables, Fruits
- Religious & Spiritual: Festivals, Puja & Rituals
- Bike: Fuel, Service
- Car: Fuel, Service
- Food: Breakfast, Lunch, Snacks, Dinner
- Transportation: Rail, Bus, Flight
- Shopping: Clothing & Accessories

Standalone leaves: Gifts Given, Work Expenses, Trip, Education, Entertainment, Health Care,
Home, and Other.

## UX flow

### Category management

- Display grouped parent/child rows and standalone leaf rows.
- Label parent and leaf roles without relying on color.
- Default creation to standalone.
- Offer Subcategory as an explicit choice and restrict parents to eligible depth-1 categories.
- Show inline depth/type/archival constraints before save.
- Explain blocked archive/reparent actions and never cascade child archival or silently move children.
- Preserve retry, loading, empty, save-failure, archive-failure, cancel, and success states.

### Transaction entry

- Search/select exact standalone leaves or child leaves.
- Show parent names as section headings, never as clickable transaction targets.
- Show full paths in split rows and review, for example `Groceries -> Vegetables`.
- Use the same exact-leaf contract for Fast Entry, card purchase, transfer fee, repeat, recurring,
  correction/refund, import mapping, and category filters.
- For stale or archived leaves, preserve the historical label and require explicit replacement.

### Accessibility

- Use 44pt/48dp targets, semantic labels, clear reading order, dynamic text, and no color-only status.
- Parent and child names must be announced together where hierarchy is relevant.

## Risks and recovery

- A parent could accidentally remain selectable when new children are added; transaction eligibility
  must be derived or validated centrally.
- Category roll-up could be duplicated across report and budget code; use shared hierarchy helpers
  owned in domain/reporting or database-adapter boundaries.
- Large category lists may make flat dropdowns unusable; implement search and grouping.
- Reparenting or archiving may leave stale draft selections; entry state must require replacement.
- Import must not infer or silently map a parent category to a child.
- No UI package may calculate totals or exact money.

## Ordered tasks

1. [001 - Define hierarchy contracts](tasks/001-hierarchy-contracts.md) - independent.
2. [002 - Add default category seed](tasks/002-default-category-seed.md) - independent of task 1
   but uses the same Category contract.
3. [003 - Rebuild category management UI](tasks/003-category-management-ui.md) - depends on task 1.
4. [004 - Apply exact leaves to entry](tasks/004-entry-leaf-selection.md) - depends on task 1.
5. [005 - Aggregate reports and budgets](tasks/005-report-budget-rollup.md) - depends on tasks 1 and 2.
6. [006 - Update import export and restore](tasks/006-import-export-backup.md) - depends on tasks 1 and 2.
7. [007 - Verify hierarchy workflows](tasks/007-hierarchy-verification.md) - depends on tasks 3 through 6.
8. [008 - Complete and archive plan](tasks/008-complete-and-archive-plan.md) - depends on every
   preceding task.

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC1: Third-level relations are rejected. | [001](tasks/001-hierarchy-contracts.md) | Repository invariant tests and focused database suite. |
| AC2: Entry surfaces expose exact leaves only. | [001](tasks/001-hierarchy-contracts.md), [004](tasks/004-entry-leaf-selection.md) | Entry validation tests and mobile focused suite. |
| AC3: Parent report/budget totals equal descendant leaf postings. | [005](tasks/005-report-budget-rollup.md) | Ledger/reporting deterministic invariant tests. |
| AC4: Reparent/archive preserve historical allocations and journals. | [001](tasks/001-hierarchy-contracts.md), [003](tasks/003-category-management-ui.md) | Database and mobile recovery tests. |
| AC5: Repeat, recurring, import, and correction handling is safe. | [004](tasks/004-entry-leaf-selection.md), [006](tasks/006-import-export-backup.md) | Mobile, import/export, and database suites. |
| AC6: Default hierarchy is seeded correctly. | [002](tasks/002-default-category-seed.md) | Database seed tests. |
| AC7: Exact money and immutable ledgers remain unchanged. | [005](tasks/005-report-budget-rollup.md), [007](tasks/007-hierarchy-verification.md) | `pnpm test:accounting`, typecheck, lint. |
| AC8: Hierarchy UI is accessible and text scalable. | [003](tasks/003-category-management-ui.md), [007](tasks/007-hierarchy-verification.md) | Mobile tests and accessibility verification. |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Acceptance criteria map to task files and verification.
- [x] Task dependencies are understood and no cycle exists.
- [x] Accounting, reporting, import, backup, and accessibility risks are surfaced.
