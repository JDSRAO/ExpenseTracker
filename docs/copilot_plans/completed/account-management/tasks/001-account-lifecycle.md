# Account lifecycle

**Status:** done

**Plan:** [Account management](../plan.md)

## Goal and scope
Add account creation, editing, and archival flows backed by the existing SQLite repository.

## Dependencies and files to inspect
No feature-plan dependency. Inspect `apps/mobile/src/screens/AccountsScreen.tsx`, `apps/mobile/src/data/sqliteRepository.ts`, `apps/mobile/src/data/types.ts`, and `packages/database/src/types.ts`.

**Prerequisite task files:** None (independent of other planned tasks); any external approval or policy gate remains as stated above.

## Outcomes and invariants
Provide validation, confirmation, loading/empty/error/success states, and accessible inputs. Reuse repository CRUD; archival must not delete journals or make old history inaccessible. Do not calculate balances in the UI. Account type, classification, currency, and credit-card relationship are immutable after creation. The edit UI must render these fields as read-only fixed values rather than allowing a save to reach a repository rejection.

## Verification and docs
Add focused mobile tests, including edit-mode coverage that account type is read-only; run `pnpm --filter @expense/mobile test`, `pnpm --filter @expense/database test`, `pnpm typecheck`, and `pnpm lint`. Update account setup documentation and repository invariants when behavior changes.

## Completion criteria
Users can create, edit, and archive accounts offline; invalid classifications/currencies are rejected with actionable errors; existing account type, classification, currency, and credit-card relationship cannot be changed through the edit UI or repository; existing account balances and history remain unchanged except for legitimate ledger postings.

