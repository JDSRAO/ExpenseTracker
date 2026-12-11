# Budget storage and period contract

**Status:** pending

## Goal and scope
Add durable budget persistence and lock period/refund/rollover behavior to the existing calculation service.

## Dependencies and files to inspect
Depends on `category-management`, `split-transactions`, and `refunds-corrections` for final semantics. Inspect `packages/domain/src/models.ts`, `packages/ledger/src/budgets.ts`, migrations, backup tests, and report definitions.

## Outcomes and invariants
Add numbered migration/repository methods; preserve exact minor units/currency; define calendar period boundaries, rollover, threshold basis points, inactive behavior, and refund attribution. Exclude transfers and repayments.

## Verification and docs
Add migration and deterministic period/refund/rollover tests. Run `pnpm test:accounting`, `pnpm --filter @expense/database test`, `pnpm --filter @expense/ledger test`, `pnpm typecheck`, and `pnpm lint`. Update data dictionary/schema/report docs.

## Completion criteria
Stored budgets calculate consistently from posted ledger facts and backup includes their full durable state.

