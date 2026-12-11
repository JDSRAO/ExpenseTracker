---
name: sqlite-migration-restore
description: Safely design or review SQLite schema migrations, backup validation, and atomic restore behavior.
---

# SQLite Migration and Restore Safety

This shared skill is available to Copilot and OpenCode.

Use for durable schema changes, migration review, backup formats, and restore workflows.

## Establish current contracts

Read `AGENTS.md`, `docs/architecture.md`, `docs/accounting-rules.md`,
`docs/schema-and-migrations.md`, and `docs/backup-and-restore.md`. Inspect `packages/database`,
the current schema version, migration sequence, repository transaction APIs, and existing tests.

## Migration rules

- Make schema changes additive and append a numbered migration; never reset, recreate, or silently
  discard a production database.
- Preserve existing data, stable IDs, UTC timestamps, schema versions, operation-log history, and
  ledger immutability.
- Test upgrades from the immediately preceding schema and relevant older supported schemas.
- Keep multi-row accounting writes atomic and validate journal balance before commit.
- Update the schema guide, data dictionary, relevant ADRs, and roadmap status for durable changes.

## Backup and restore rules

- Preserve the declared backup format, compatibility/version handling, and checksum contract.
- Parse, validate references, and verify journals in staging before touching the active store.
- Restore atomically only after the staged dataset passes validation. A malformed or incompatible
  backup must leave current data unchanged and return an explicit error or warning.
- Test invalid checksums, unsupported versions, broken references, unbalanced journals, and
  failure/retry behavior where relevant.

## Verify

Add deterministic migration/restore tests. Run `pnpm test:accounting` for migration or accounting
behavior changes, then `pnpm typecheck`, `pnpm lint`, and the narrowest relevant database tests.
Describe upgrade behavior and any compatibility limits explicitly.
