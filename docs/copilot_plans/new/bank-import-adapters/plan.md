# Bank-specific import adapters

**Status:** planned

## Goal and user value
Reduce manual CSV mapping for selected bank formats while keeping all financial choices explicit.

## Scope and exclusions
Include a small approved initial set of CSV adapters and tests over the generic import contract. Exclude online bank access, credential handling, and PDF/OFX/QIF unless separately approved.

## Current behavior and architecture
`packages/import-export/src/index.ts` defines generic `ImportAdapter`; import guide states native adapters are future work. Build adapters as mapping proposals; user remains responsible for confirming account, category, currency, date and signs.

## Flow, invariants, and risks
Detect/choose format, preview proposed mapping, allow edits, validate every row, and show ambiguous/unsupported format errors. Risk: bank layout changes or false-positive detection.

## Decisions and acceptance
Initial bank/format list is an open product decision; do not infer a region or institution. Acceptance: adapter cannot bypass generic validation or silently post rows.

## Tasks and dependencies
1. `001-format-selection-and-contract-tests` — depends on approved format list and guided CSV import.
2. `002-adapter-implementation` — depends on task 1.

