# Bank adapter implementation

**Status:** pending

**Plan:** [Bank-specific import adapters](../plan.md)

## Goal and scope
Implement the approved adapters as proposals over the generic import workflow.

## Dependencies and files to inspect
Depends on `001-format-selection-and-contract-tests`.

**Prerequisite task files:** [001 - Select formats and test contracts](001-format-selection-and-contract-tests.md).

## Outcomes and invariants
Adapters identify columns/conventions only; the user confirms account/category/currency and all rows still pass shared validation, duplicate detection, audit, and idempotent import.

## Verification and docs
Add fixtures for each approved format and changed-layout recovery. Run `pnpm --filter @expense/import-export test`, `pnpm --filter @expense/database test`, `pnpm typecheck`, and `pnpm lint`. Document supported versions.

## Completion criteria
Supported files import via explicit review; unsupported or ambiguous files return visible errors and are not posted.

