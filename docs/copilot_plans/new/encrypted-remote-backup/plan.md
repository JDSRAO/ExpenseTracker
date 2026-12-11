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
1. `001-backup-threat-model-and-key-decision` — prerequisite.
2. `002-encrypted-upload-and-restore` — blocked until approval; coordinate auth/provider if chosen.

