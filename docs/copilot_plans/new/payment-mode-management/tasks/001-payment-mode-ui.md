# Payment mode UI

**Status:** pending

**Plan:** [Payment mode management](../plan.md)

## Goal and scope
Add payment-mode list/create/edit/archive flows backed by the existing repository.

## Dependencies and files to inspect
No feature-plan dependency. Inspect `packages/domain/src/models.ts`, `packages/database/src/types.ts`, `apps/mobile/src/data/sqliteRepository.ts`, and fast-entry option loading.

**Prerequisite task files:** None (independent of other planned tasks); any external approval or policy gate remains as stated above.

## Outcomes and invariants
Show seeded and custom modes, active state, validation, and archive confirmation. Keep payment mode descriptive only; never use it to select or change an account.

## Verification and docs
Add mobile and repository tests. Run `pnpm --filter @expense/mobile test`, `pnpm --filter @expense/database test`, `pnpm typecheck`, and `pnpm lint`. Update user guidance if needed.

## Completion criteria
Users can manage custom modes offline and archived modes do not disappear from historical transactions.

