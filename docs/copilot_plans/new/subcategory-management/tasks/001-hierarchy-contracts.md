# 001 - Define hierarchy contracts

**Status:** pending

**Plan:** [Subcategory management](../plan.md)

## Goal

Add validated, reusable hierarchy and exact-leaf contracts for a maximum two-level category tree.

## Dependencies

No prerequisites.

**Prerequisite task files:** None.

## Scope

- Inspect `packages/domain/src/models.ts`, `packages/validation/src/records.ts`, and category
  repository methods.
- Add depth, parent, and exact-leaf result types or helper functions at the owning domain boundary.
- Enforce: no self-parent, same workspace/type, no cycle, no depth above 2, and no parent that already
  has a parent.
- Return exact-leaf eligibility for transaction entry while preserving standalone leaves.
- Keep category ledger accounts and posting behavior unchanged.

## Test-first step

Update `packages/database/src/__tests__/repository.test.ts` and
`packages/validation/src/records.test.ts` to prove:

- a level-2 category cannot become a parent;
- a grandchild/third-level relation is rejected;
- standalone leaves remain eligible;
- a parent with active children is excluded from exact-leaf results;
- reparent/archive behavior does not change existing category IDs.

Run the focused test before implementation:

`pnpm --filter @expense/database test`

The test is expected to fail because arbitrary-depth hierarchy and exact-leaf metadata are absent.

## Implementation outcomes

- Central hierarchy helpers are reusable by database and mobile adapters.
- Existing parent `parentId` remains stable.
- Repository create/update/reparent/archive operations reject invalid depth and preserve history.
- A transaction category selection contract can distinguish parent, child, standalone leaf, and
  inactive/archived state.

## Verification and docs

- `pnpm --filter @expense/database test`
- `pnpm --filter @expense/domain test`
- `pnpm test:accounting`
- `pnpm typecheck`
- `pnpm lint`
- Update `docs/data-dictionary.md` and `docs/schema-and-migrations.md` if the implementation adds
  indexes or requires no migration; document the invariant even if schema shape is unchanged.

## Completion criteria

- Third-level and cycle relations are impossible through repository operations.
- Standalone leaves and child leaves are distinguishable from parents.
- Posted journals and historical category IDs remain unchanged.
