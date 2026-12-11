# Backup threat model and key decision

**Status:** pending

## Goal and scope
Define attacker assumptions, encryption boundary, key ownership, recovery, and metadata exposure.

## Dependencies and files to inspect
No code dependency. Inspect local backup validation, `docs/backup-and-restore.md`, security/privacy requirements, and approved provider options.

## Outcomes and invariants
Compare credible client-side encryption/key recovery choices; record key loss, compromised-device, server access, retention, deletion, and migration behavior. Obtain security/product approval.

## Verification and docs
Write an ADR/threat model with review criteria. Do not implement custom cryptography or add a provider in this task.

## Completion criteria
Approved threat model and key lifecycle define testable confidentiality, integrity, recovery, and deletion requirements.

