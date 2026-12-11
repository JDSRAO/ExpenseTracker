# Settings backup and restore

**Status:** pending

**Plan:** [Local backup and restore workflow](../plan.md)

## Goal and scope
Expose safe local backup creation and restoration in mobile Settings.

## Dependencies and files to inspect
Depends on `001-backup-file-boundary`. Inspect `apps/mobile/src/screens/SettingsScreen.tsx`, repository interfaces, and platform file/share APIs.

**Prerequisite task files:** [001 - Backup file boundary](001-backup-file-boundary.md).

## Outcomes and invariants
Add progress, unencrypted warning, compatibility/warning preview, destructive-action confirmation, cancellation, success and actionable failure states. Never silently replace the current workspace/database.

## Verification and docs
Add mobile tests for warning/confirmation/error flows; run `pnpm --filter @expense/mobile test`, `pnpm --filter @expense/database test`, `pnpm typecheck`, and `pnpm lint`. Update backup/restore guide.

## Completion criteria
Users can export and restore backups locally; any validation/restore failure leaves existing data accessible.

