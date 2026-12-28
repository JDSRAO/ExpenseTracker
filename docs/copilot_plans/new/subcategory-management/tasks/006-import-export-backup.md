# 006 - Update import, export, and backup

**Status:** pending

**Plan:** [Subcategory management](../plan.md)

## Goal

Preserve hierarchy and stable category references across CSV import, exports, and backup/restore.

## Dependencies

Depends on [001 - Define hierarchy contracts](001-hierarchy-contracts.md) and
[002 - Add default category seed](002-default-category-seed.md).

**Prerequisite task files:**
[001 - Define hierarchy contracts](001-hierarchy-contracts.md),
[002 - Add default category seed](002-default-category-seed.md).

## Scope

- Add hierarchy-aware category presentation to CSV mapping and category filters.
- Allow mapping only to exact eligible leaves; never infer or silently convert a parent to a child.
- Preserve parent IDs and category payloads in backup snapshots.
- Validate cross-workspace and depth invariants during restore.
- Add full category paths to report/export metadata where useful.
- Preserve stable source/correlation/revision fields.

## Test-first step

Update `packages/import-export/src/import-export.test.ts`,
`packages/database/src/__tests__/repository.test.ts`, and backup/media tests for hierarchy payload
and restore validation.

Run before implementation:

`pnpm --filter @expense/import-export test`

The test is expected to fail because category mappings are flat and parent depth is not validated.

## Implementation outcomes

- CSV mapping uses exact leaves and explicit names.
- Backup/restore validates hierarchy without recreating the database.
- Exports identify full category paths without changing ledger category IDs.

## Verification and docs

- `pnpm --filter @expense/import-export test`
- `pnpm --filter @expense/database test`
- `pnpm test:accounting`
- `pnpm typecheck`
- `pnpm lint`
- Update `docs/import-guide.md`, `docs/export-formats.md`, `docs/backup-and-restore.md`, and
  `docs/data-dictionary.md`.

## Completion criteria

- Parent mappings require explicit leaf resolution or remain rejected.
- Restore validation catches invalid cross-workspace/depth relationships.
- Backups preserve stable category IDs and hierarchy.
