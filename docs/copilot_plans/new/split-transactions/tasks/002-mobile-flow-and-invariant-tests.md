# Split mobile flow

**Status:** pending

**Plan:** [Split transactions](../plan.md)

## Goal and scope
Add an accessible allocation editor to transaction entry and surface validation/recovery.

## Dependencies and files to inspect
Depends on `001-split-entry-contract`. Inspect `apps/mobile/src/screens/FastEntryScreen.tsx`, entry validation, shared fields, and `packages/reporting`.

**Prerequisite task files:** [001 - Split entry contract](001-split-entry-contract.md).

## Outcomes and invariants
Support add/remove rows, remaining amount feedback, category filtering by transaction type, screen-reader announcements, keyboard-safe layout, and clear disabled reasons. UI delegates all financial validation/calculation to approved exact-money/domain services.

## Verification and docs
Add focused component/service tests and report fixture coverage. Run `pnpm --filter @expense/mobile test`, `pnpm --filter @expense/reporting test`, `pnpm test:accounting`, `pnpm typecheck`, and `pnpm lint`.

## Completion criteria
Users can submit valid splits, understand invalid allocations, and see split-based reports match posted journals.

