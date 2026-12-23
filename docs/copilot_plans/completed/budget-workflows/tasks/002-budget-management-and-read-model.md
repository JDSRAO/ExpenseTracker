# Budget management and read model

**Status:** done

**Plan:** [Budget workflows](../plan.md)

## Goal and scope
Connect budget CRUD, read models, and mobile management/display.

## Dependencies and files to inspect
Depends on `001-budget-storage-and-period-contract`. Inspect `apps/mobile/src/screens/BudgetsScreen.tsx`, repository interfaces, and `packages/ledger/src/budgets.ts`.

**Prerequisite task files:** [001 - Budget storage and period contract](001-budget-storage-and-period-contract.md).

## Outcomes and invariants
Provide create/edit/archive, period/category selection, progress, warning/exceeded states, empty/loading/error and accessible explanations. UI renders service results only; disabled actions state why.

## Verification and docs
Add repository/mobile tests for periods, refunds, no-budget state, and thresholds. Run `pnpm --filter @expense/mobile test`, `pnpm --filter @expense/database test`, `pnpm test:accounting`, `pnpm typecheck`, and `pnpm lint`. Update budget guide.

Verified: mobile tests pass with 114 cases, database and accounting suites pass, typecheck and lint pass.

## Completion criteria
Budgets are manageable offline and displayed values match ledger-derived calculations.

