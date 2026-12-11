# Local backup and restore workflow

**Status:** planned

## Goal and user value
Let users export a local backup and restore only a fully validated snapshot without risking current data.

## Scope and exclusions
Include local file handling, backup labeling, compatibility/warning preview, confirmation, staging, and recovery. Keep backups clearly labeled unencrypted. Exclude remote/encrypted backup.

## Current behavior and architecture
Database repository exposes `createBackup`, `validateBackup`, and `restoreBackup`; tests cover invalid restore. `SettingsScreen.tsx` says backup/restore UI is not exposed. Reuse staging restore and checksum validation.

## Flow, invariants, and risks
Export confirms destination and unencrypted status. Restore selects file, validates format/schema/checksum/references, previews warnings, confirms replacement, then reports success/failure. Invalid input must not alter active data. Accessibility and cancellation are required.

## Decisions and acceptance
No encryption claim; no overwrite before successful validation. Each new durable feature must extend backup coverage. Acceptance: restore is atomic and failed restores preserve the active dataset.

## Tasks and dependencies
1. `001-backup-file-boundary` — independent of feature plans, but coordinate schema coverage.
2. `002-settings-flow-and-restore-tests` — depends on task 1.

