# Guided CSV import

**Status:** planned

## Goal and user value
Import local transaction files with explicit mappings, visible row outcomes, and safe retry.

## Scope and exclusions
Include local file selection, encoding/delimiter, preview, column/date/number mapping, account/category mapping, duplicates, validation, confirmation, audit and import summary. Exclude bank-specific adapters and non-CSV formats.

## Current behavior and architecture
`packages/import-export/src/index.ts` already parses and validates CSV and defines retry-safe batches/`ImportAdapter`; there is no mobile import flow or complete import-to-ledger repository command. Use the existing contracts and database transaction boundary.

## Flow, invariants, and risks
Select locally, map explicitly, preview all rows, review errors/duplicates, confirm valid rows, then show imported/skipped results. Never infer account/currency or silently drop a row. Risk: long imports and crash/retry consistency.

## Decisions and acceptance
Use atomic or idempotent bounded batches as the existing contract permits; keep stable batch/source-row IDs and audit. Acceptance: every input row has an explicit outcome and retries do not duplicate journals.

## Tasks and dependencies
1. `001-import-commit-contract` — depends on account/category mapping availability.
2. `002-guided-mobile-import` — depends on task 1.

