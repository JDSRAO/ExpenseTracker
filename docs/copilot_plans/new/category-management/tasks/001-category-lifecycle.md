# Category lifecycle

**Status:** pending

**Plan:** [Category management](../plan.md)

## Goal and scope
Build offline category create/edit/archive screens using the existing repository contract.

## Dependencies and files to inspect
No feature-plan dependency. Inspect `packages/domain/src/models.ts`, `packages/database/src/types.ts`, `apps/mobile/src/data/sqliteRepository.ts`, and mobile navigation/screens.

**Prerequisite task files:** None (independent of other planned tasks); any external approval or policy gate remains as stated above.

## Outcomes and invariants
Support income/expense type, parent, active state, accessible colors/icons, and default category editing. Provide validation and loading/empty/error/success states. Archive, never erase, categories referenced by history.

## Verification and docs
Add mobile tests for CRUD, type filtering, and archive confirmation; run `pnpm --filter @expense/mobile test`, `pnpm --filter @expense/database test`, `pnpm typecheck`, and `pnpm lint`. Update the data dictionary or category guidance if needed.

## Completion criteria
Users can manage categories offline and historical transaction labels remain available after archival.

