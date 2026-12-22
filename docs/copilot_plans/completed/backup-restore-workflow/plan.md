# Local backup and restore workflow

**Status:** completed

## Goal and user value
Let users export a local backup and restore only a fully validated snapshot without risking current data.

## Scope and exclusions
Include local file handling, backup labeling, compatibility/warning preview, confirmation, staging, and recovery. Keep backups clearly labeled unencrypted. Exclude remote/encrypted backup.

## Current behavior and architecture
The database repository exposes `createBackup`, `validateBackup`, and `restoreBackup`. Settings provides local JSON backup export/share and file restore with compatibility preview and destructive confirmation. Restore validates before replacing data and performs replacement in one SQLite transaction so a failed restore preserves the active dataset.

## Flow, invariants, and risks
Export confirms destination and unencrypted status. Restore selects file, validates format/schema/checksum/references, previews warnings, confirms replacement, then reports success/failure. Invalid input must not alter active data. Accessibility and cancellation are required.

## Decisions and acceptance
No encryption claim; no overwrite before successful validation. Each new durable feature must extend backup coverage. Acceptance: restore is atomic and failed restores preserve the active dataset.

## Tasks and dependencies
1. [001 - Backup file boundary](tasks/001-backup-file-boundary.md) — independent of feature plans, but coordinate schema coverage; prerequisite task files: none (independent of other planned tasks); any external approval or policy gate remains as stated.
2. [002 - Settings backup and restore](tasks/002-settings-flow-and-restore-tests.md) — depends on [001 - Backup file boundary](tasks/001-backup-file-boundary.md); prerequisite task files: [001 - Backup file boundary](tasks/001-backup-file-boundary.md).
3. [003 - Complete and archive plan](tasks/003-complete-and-archive-plan.md) — final status audit and archive gate; depends on [001 - Backup file boundary](tasks/001-backup-file-boundary.md) and [002 - Settings backup and restore](tasks/002-settings-flow-and-restore-tests.md).


## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Restore is atomic and failed restores preserve the active dataset. | [001 - Backup file boundary](tasks/001-backup-file-boundary.md); [002 - Settings backup and restore](tasks/002-settings-flow-and-restore-tests.md) | Verification sections: [001 - Backup file boundary verification](tasks/001-backup-file-boundary.md#verification-and-docs); [002 - Settings backup and restore verification](tasks/002-settings-flow-and-restore-tests.md#verification-and-docs). |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Acceptance criteria map to task files and their verification steps.
- [x] Task links resolve, dependencies agree, and the task graph is acyclic.
- [x] Risks and recovery concerns are visible; unresolved decisions remain explicit.
