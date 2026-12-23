# Budget storage and period contract

**Status:** done

**Plan:** [Budget workflows](../plan.md)

## Goal and scope
Add durable budget persistence and lock period/refund/rollover behavior to the existing calculation service.

## Dependencies and files to inspect
Depends on `category-management`, `split-transactions`, and `refunds-corrections` for final semantics. Inspect `packages/domain/src/models.ts`, `packages/ledger/src/budgets.ts`, migrations, backup tests, and report definitions.

**Prerequisite task files:** [001 - Category lifecycle](../../../completed/category-management/tasks/001-category-lifecycle.md); [001 - Split entry contract](../../../completed/split-transactions/tasks/001-split-entry-contract.md); [001 - Refund links and posting](../../../completed/refunds-corrections/tasks/001-refund-links-and-atomic-posting.md). All three external tasks must have persisted status `done` before implementation begins.

## Outcomes and invariants
Add numbered migration/repository methods; preserve exact minor units/currency; define calendar period boundaries, rollover, threshold basis points, inactive behavior, and refund attribution. Exclude transfers and repayments.

## Verification and docs
Add migration and deterministic period/refund/rollover tests. Run `pnpm test:accounting`, `pnpm --filter @expense/database test`, `pnpm --filter @expense/ledger test`, `pnpm typecheck`, and `pnpm lint`. Update data dictionary/schema/report docs.

Verified: migration 12 and budget repository backup/restore coverage pass database tests;
ledger period and refund/rollover calculations pass accounting tests; typecheck and lint pass.

## Completion criteria
Stored budgets calculate consistently from posted ledger facts and backup includes their full durable state.

