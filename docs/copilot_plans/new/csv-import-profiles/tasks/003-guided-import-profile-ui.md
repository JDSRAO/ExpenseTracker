# 003 - Integrate profiles into guided import

**Status:** pending

Plan: [Saved CSV import profiles](../plan.md)

## Goal and scope

Let users choose, correct, save, update, and archive a CSV profile from the existing import workflow.

## Prerequisites and verified files

Depends on [001 - Define profile contract and matching](001-profile-contract-and-matching.md) and [002 - Persist profiles and extend backup](002-profile-persistence-and-backup.md). Inspect `apps/mobile/src/screens/GuidedCsvImportScreen.tsx`, `apps/mobile/src/screens/guidedImport.ts`, and related tests.

## Outcomes and invariants

- Clearly label matched configuration as a suggestion and show which profile was used.
- Require current valid account/category/currency choices before preview.
- Keep preview, row errors, duplicate decisions, commit confirmation, retry, and audit summary unchanged.
- Show profile load/save errors with a manual-import recovery path.

## Tests and documentation

Add mobile tests for profile suggestion, correction, save/update/archive, stale mapping, cancel, and failure recovery. Run `pnpm --filter @expense/mobile test`, `pnpm --filter @expense/import-export test`, `pnpm --filter @expense/database test`, `pnpm test:accounting`, `pnpm typecheck`, and `pnpm lint`.

## Completion criteria

Profile use remains optional, every import is reviewed and confirmed, and existing import regression tests pass.
