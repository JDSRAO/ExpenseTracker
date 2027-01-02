# P0-010: CSV import screen copy

**Status:** pending

**Plan:** [Full plain-language pass](../plan.md)

## Goal and scope

Replace CSV mapping and audit technical terms with plain language on the import screen.

## File references and current copy

| Screen | Line(s) | Current copy | Plain copy |
|---|---|---|---|
| GuidedCsvImportScreen.tsx | ~60 | "CSV mapping" | "Column mapping" |
| GuidedCsvImportScreen.tsx | ~115 | "Audit summary" | "Import summary" |
| GuidedCsvImportScreen.tsx | ~660 | "Posting each row in the SQLite import audit. Do not cancel during progress." | "We're recording each row in the import audit. Do not cancel during progress." |
| GuidedCsvImportScreen.tsx | ~670 | "Posting each row in the SQLite import audit. Do not cancel during progress." | "We're recording each row in the import audit. Do not cancel during progress." |

## Outcomes and invariants

- No CSV parsing, validation, or import logic is changed.
- Import behavior, retries, and duplicate detection remain exactly the same.
- Only the copy describing the import process changes.

## Verification and docs

- Run `pnpm --filter @expense/mobile test -- --grep "GuidedCsvImportScreen"` — all tests pass.
- Run `pnpm typecheck` and `pnpm lint` — no new errors.
- Visually confirm on the running app that import copy uses plain language.

## Completion criteria

- All CSV import screen copy replacements are in place.
- No test failures introduced by the copy changes.
- Plan task marked `done`.