# 001 - Define profile contract and matching

**Status:** pending

Plan: [Saved CSV import profiles](../plan.md)

## Goal and scope

Define a serializable, workspace-scoped CSV profile and deterministic matching that returns suggestions only.

## Prerequisites and verified files

No prerequisites. Inspect `packages/import-export/src/index.ts`, `packages/import-export/src/import-export.test.ts`, `apps/mobile/src/screens/guidedImport.ts`, and `apps/mobile/src/screens/GuidedCsvImportScreen.tsx`.

## Outcomes and invariants

- Include only layout/configuration data and stable mapping values; never retain transaction row contents.
- Fingerprint normalized headers/layout deterministically and handle duplicate/changed headers as explicit non-matches.
- Treat account/category/payment IDs and currency as explicit user selections. Validate workspace and current availability before use.
- Return a suggestion requiring confirmation; do not bypass `validateCsvImport`.

## Tests and documentation

Add tests for exact matching, changed/duplicate columns, different workspaces, invalid mappings, and no classification/posting side effects. Run `pnpm --filter @expense/import-export test`, `pnpm typecheck`, and `pnpm lint`. Update `docs/import-guide.md` with the profile behavior.

## Completion criteria

The profile contract and matching are pure, deterministic, and covered by focused tests.
