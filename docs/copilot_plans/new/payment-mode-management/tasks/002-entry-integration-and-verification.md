# Entry integration

**Status:** pending

**Plan:** [Payment mode management](../plan.md)

## Goal and scope
Ensure the entry workflow offers only active payment modes and retains historical selections.

## Dependencies and files to inspect
Depends on `001-payment-mode-ui`. Inspect `apps/mobile/src/screens/FastEntryScreen.tsx`, `apps/mobile/src/data/sqliteRepository.ts`, and entry tests.

**Prerequisite task files:** [001 - Payment mode UI](001-payment-mode-ui.md).

## Outcomes and invariants
Refresh choices after mode changes; reject stale/inactive mode IDs at the repository boundary with an actionable message. Do not alter ledger construction based on mode.

## Verification and docs
Add deterministic tests for active/inactive choices and persisted history. Run `pnpm --filter @expense/mobile test`, `pnpm --filter @expense/database test`, `pnpm test:accounting`, `pnpm typecheck`, and `pnpm lint`.

## Completion criteria
Entry selection and stored transactions respect mode lifecycle without changing journal postings.

