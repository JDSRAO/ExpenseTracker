# 001 - Define media and backup container contract

**Status:** pending

Plan: [Transaction receipt attachments](../plan.md)

## Goal and scope

Choose supported Expo-compatible capture/picker and archive mechanisms, and define a versioned, validated receipt backup contract.

## Prerequisites and verified files

No prerequisites. Inspect `apps/mobile/package.json`, `apps/mobile/src/screens/SettingsScreen.tsx`, `packages/import-export/src/index.ts`, `packages/database/src/types.ts`, and `docs/backup-and-restore.md`.

## Outcomes and invariants

- Support images and PDFs with a 25 MiB per-file limit; do not store arbitrary external URIs.
- Define attachment manifest fields, stable identifiers, checksums, content types, and safe path rules.
- Stage and validate complete backups before restore; specify rollback/recovery behavior for filesystem or SQLite failure without claiming a single cross-resource transaction.
- Preserve existing JSON backup restore compatibility and ensure media contents, not just metadata, are included in new backups.
- Select maintained compatible packages only after confirming Expo/platform support and licensing; dependency-manifest changes are part of implementation task 002.

## Tests and documentation

Add pure contract tests for manifest validity, limits, checksum mismatch, unsafe paths, unsupported versions, and old backup compatibility. Run `pnpm --filter @expense/import-export test`, `pnpm --filter @expense/database test`, `pnpm typecheck`, and `pnpm lint`. Update backup/privacy docs with the chosen format.

## Completion criteria

The format, platform API, limits, and recoverable staged-restore contract are explicit and testable.
