# 003 - Add goal read model and mobile workflow

**Status:** done

Plan: [Savings allocations and debt goals](../plan.md)

## Goal and scope

Expose ledger-derived savings allocation coverage and debt progress through an accessible mobile Goals workflow.

## Prerequisites and verified files

Depends on [001 - Define goal and progress contracts](001-goal-and-progress-contracts.md) and [002 - Persist goals and extend backup](002-goal-persistence-and-backup.md). Inspect `apps/mobile/src/App.tsx`, `apps/mobile/src/navigation/types.ts`, `apps/mobile/src/screens/DashboardScreen.tsx`, `apps/mobile/src/data/types.ts`, and account/transaction screen tests.

## Outcomes and invariants

- Add a Dashboard entry point and typed Goals route; avoid adding a bottom tab without a separate UX decision.
- Create/edit/archive savings and debt goals; display account balance, allocated total, shortfall, baseline, target, and current liability distinctly.
- Keep calculation in reporting/service code; UI formats returned exact-money values only.
- Provide loading, empty, validation, account unavailable, insufficient allocation, shortfall, debt-regression, confirmation, and retryable error states.
- Accessible labels explain whether values are actual ledger balances or earmarked goals; no misleading save/transfer controls.

## Tests and documentation

Add reporting and mobile tests for normal, empty, shortfall, archived account, underfunded, debt regression, target reached, cancel, and persistence failure states. Run `pnpm --filter @expense/reporting test`, `pnpm --filter @expense/mobile test`, `pnpm test:accounting`, `pnpm typecheck`, and `pnpm lint`. Update user guidance and roadmap only at plan completion/status transition.

## Completion criteria

Mobile screens consume goal service results, preserve finance invariants, and pass all focused and accounting checks.

## Executed verification evidence

- `pnpm --filter @expense/reporting test`: 8 tests passed.
- `pnpm --filter @expense/mobile test`: 15 test files and 83 tests passed.
- Mobile coverage includes savings shortfall, debt regression, archived account, persistence failure, and cancel recovery, supporting AC-02, AC-03, and AC-05.
