# Hierarchy validation

**Status:** pending

**Plan:** [Category management](../plan.md)

## Goal and scope
Enforce safe parent/child category relationships and type compatibility.

## Dependencies and files to inspect
Depends on `001-category-lifecycle`. Inspect category validation, repository tests, and `packages/domain/src/models.ts`.

**Prerequisite task files:** [001 - Category lifecycle](001-category-lifecycle.md).

## Outcomes and invariants
Reject cycles, self-parenting, and incompatible income/expense parent assignments. Define safe behavior when archiving or reparenting a category with children; surface errors rather than silently moving records.

## Verification and docs
Add deterministic boundary tests and document the chosen child behavior. Run `pnpm --filter @expense/database test`, `pnpm --filter @expense/mobile test`, `pnpm typecheck`, and `pnpm lint`.

## Completion criteria
Invalid hierarchies cannot be saved, valid reparenting is recoverable, and existing transaction allocations are not rewritten.

