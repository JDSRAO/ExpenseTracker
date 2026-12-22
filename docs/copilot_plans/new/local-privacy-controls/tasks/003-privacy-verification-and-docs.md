# 003 - Verify, document, and complete

**Status:** pending

Plan: [On-device privacy controls](../plan.md)

## Goal and scope

Complete platform smoke checks, accessibility/error-copy review, and privacy documentation.

## Prerequisites and verified files

Depends on [002 - Implement local lock and preview redaction](002-local-lock-and-preview-redaction.md). Inspect changed mobile tests and `docs/backup-and-restore.md`.

## Outcomes and invariants

- Verify Android and iOS behavior for backgrounding, app switcher preview, OS auth dialogs, and picker handoff.
- Document precisely that the lock/redaction does not encrypt the local database or JSON backups.
- Confirm accessibility focus, screen-reader announcement, text scaling, and recoverability.

## Tests and documentation

Run `pnpm --filter @expense/mobile test`, `pnpm typecheck`, `pnpm lint`, and `pnpm build`; perform supported-device smoke tests and document platform limitations in user/privacy guidance.

## Completion criteria

Required device checks and all automated checks pass; copy makes no unsupported security claim.
