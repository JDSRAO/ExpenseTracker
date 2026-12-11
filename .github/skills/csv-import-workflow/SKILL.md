---
name: csv-import-workflow
description: Build or change local CSV import parsing, mapping, validation, retries, duplicate detection, and audit behavior.
---

# CSV Import Workflow

This shared skill is available to Copilot and OpenCode.

Use for CSV parsing, import UX, import adapters, resumability, duplicate detection, and import
audit changes.

## Read and inspect

Read `AGENTS.md`, `docs/architecture.md`, `docs/accounting-rules.md`, and `docs/import-guide.md`.
Inspect `packages/import-export`, ledger/database import call sites, package exports, and tests.
Keep parsing and mapping behavior out of unrelated mobile components.

## Required behavior

- Preserve quoted delimiters, multiline fields, UTF-8 data, and every source row.
- Make date formats, separators, sign conventions, and field mappings explicit; never infer a
  missing account, currency, exchange rate, or category.
- Validate rows before posting and show invalid/skipped rows and reasons in the import summary.
- Use stable `batchId` and `sourceRowId` values for resumability and idempotent retry.
- Detect duplicate candidates without silently discarding rows; require an explicit decision where
  product behavior calls for it.
- Post each atomic batch in one SQLite transaction, validate journals, and preserve the import
  audit/operation log.
- Use exact integer minor-unit money; do not parse financial amounts through floating-point
  arithmetic.

## Verify

Add focused deterministic tests for parsing edge cases, mapping/validation, partial acceptance,
retry idempotency, and any changed ledger effect. Run `pnpm test:accounting`, then
`pnpm typecheck`, `pnpm lint`, and the narrowest importer tests. Update the import guide and
roadmap status if the supported workflow changes.
