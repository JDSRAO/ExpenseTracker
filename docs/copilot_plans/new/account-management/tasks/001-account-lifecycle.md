# Account lifecycle

**Status:** pending

**Plan:** [Account management](../plan.md)

## Goal and scope
Add account creation, editing, and archival flows backed by the existing SQLite repository.

## Dependencies and files to inspect
No feature-plan dependency. Inspect `apps/mobile/src/screens/AccountsScreen.tsx`, `apps/mobile/src/data/sqliteRepository.ts`, `apps/mobile/src/data/types.ts`, and `packages/database/src/types.ts`.

**Prerequisite task files:** None (independent of other planned tasks); any external approval or policy gate remains as stated above.

## Outcomes and invariants
Provide validation, confirmation, loading/empty/error/success states, and accessible inputs. Reuse repository CRUD; archival must not delete journals or make old history inaccessible. Do not calculate balances in the UI.

## Verification and docs
Add focused mobile tests; run `pnpm --filter @expense/mobile test`, `pnpm --filter @expense/database test`, `pnpm typecheck`, and `pnpm lint`. Update account setup documentation if behavior changes.

## Completion criteria
Users can create, edit, and archive accounts offline; invalid classifications/currencies are rejected with actionable errors; existing account balances and history remain unchanged except for legitimate ledger postings.

