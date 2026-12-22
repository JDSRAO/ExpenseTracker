# Select formats and test contracts

**Status:** pending

**Plan:** [Bank-specific import adapters](../plan.md)

## Goal and scope
Approve initial bank formats and lock adapter behavior before implementation.

## Dependencies and files to inspect
Depends on `guided-csv-import`. Inspect `ImportAdapter`, existing CSV parser/validator, and import guide.

**Prerequisite task files:** [001 - Import commit contract](../../../completed/guided-csv-import/tasks/001-import-commit-contract.md); [002 - Guided mobile import](../../../completed/guided-csv-import/tasks/002-guided-mobile-import.md).

## Outcomes and invariants
Record supported format samples/versions, safe detection criteria, required user confirmation, and what happens on unknown/changed columns. Obtain explicit decision on the initial set; do not assume bank or country.

## Verification and docs
Add generic adapter contract fixtures for valid, ambiguous, malformed, and changed formats. Run `pnpm --filter @expense/import-export test`, `pnpm typecheck`, and `pnpm lint`. Update import guide.

## Completion criteria
Each chosen format has versioned fixture coverage and an explicit fallback to manual mapping.

