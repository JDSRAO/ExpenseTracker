# Encrypted remote backup

**Status:** planned

## Goal and user value
Offer optional remote backups that protect user data and can be restored safely.

## Scope and exclusions
Include threat model, client/server encryption boundary, key recovery, versioning, transport/storage integration, and validated restore. Exclude sync and shared workspaces.

## Current behavior and architecture
Local unencrypted JSON backup/restore is documented and database services exist; encrypted remote backup is Phase 3 planned. No cryptographic or cloud provider is selected.

## Flow, invariants, and risks
Opt in, explain encryption/recovery limits, create/upload backup, list versions, validate/decrypt to staging, preview warnings, confirm restore. Risk: unrecoverable key loss, metadata leakage, rollback/tampering.

## Decisions and acceptance
Require approved threat model, cryptographic design, key ownership/recovery, provider, and retention. Never claim end-to-end encryption absent verification. Acceptance: wrong key/tampering cannot alter active data.

## Tasks and dependencies
1. [001 - Backup threat model and key decision](tasks/001-backup-threat-model-and-key-decision.md) — prerequisite; prerequisite task files: none (independent of other planned tasks); any external approval or policy gate remains as stated.
2. [002 - Encrypted remote backup](tasks/002-encrypted-upload-and-restore.md) — blocked until approval; coordinate auth/provider if chosen; prerequisite task files: [001 - Backup threat model and key decision](tasks/001-backup-threat-model-and-key-decision.md), [001 - Authentication decision](../authentication/tasks/001-auth-provider-and-data-ownership-decision.md), [001 - Sync provider decision](../cloud-synchronization/tasks/001-sync-provider-protocol-decision.md).


3. [003 - Complete and archive plan](tasks/003-complete-and-archive-plan.md) — final status audit and archive gate; depends on [001 - Backup threat model and key decision](tasks/001-backup-threat-model-and-key-decision.md) and [002 - Encrypted remote backup](tasks/002-encrypted-upload-and-restore.md).

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: A wrong key or tampering cannot alter active data. | [001 - Backup threat model and key decision](tasks/001-backup-threat-model-and-key-decision.md); [002 - Encrypted remote backup](tasks/002-encrypted-upload-and-restore.md) | Verification sections: [001 - Backup threat model and key decision verification](tasks/001-backup-threat-model-and-key-decision.md#verification-and-docs); [002 - Encrypted remote backup verification](tasks/002-encrypted-upload-and-restore.md#verification-and-docs). |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Acceptance criteria map to task files and their verification steps.
- [x] Task links resolve, dependencies agree, and the task graph is acyclic.
- [x] Risks and recovery concerns are visible; unresolved decisions remain explicit.
