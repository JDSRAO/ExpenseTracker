---
name: offline-sync-contract-reviewer
description: Design or review offline-first sync boundaries, operation semantics, idempotency, and conflict resolution for financial data.
---

# Offline and Sync Contract Reviewer

This shared skill is available to Copilot and OpenCode.

Use when designing or changing sync contracts, operation logs, conflict handling, or future
network adapters.

## Read and inspect

Read `AGENTS.md`, `docs/architecture.md`, `docs/future-sync.md`, and
`packages/sync-contracts/README.md`. Inspect sync-contract types and tests. Keep networking out of
domain, validation, ledger, and local persistence packages.

## Contract requirements

- Preserve offline usability: local entry, balances, reports, imports, and exports must not require
  network access.
- Use stable entity/operation IDs, client identity, revision and schema metadata, dependencies,
  idempotency keys, cursors, and explicit acknowledgements/rejections as specified by the current
  contract.
- Do not resolve posted journal conflicts with last-write-wins or overwrite history by timestamp.
  Represent accounting corrections as auditable reversal/replacement operations.
- Define retry, duplicate delivery, ordering, bootstrap, rejection, and conflict behavior
  explicitly. Keep non-financial field resolution separate from posted finance data.
- Do not expose UI controls that imply a live sync service exists when only a disabled adapter is
  available.

## Verify

Add deterministic tests for idempotent retries, conflict outcomes, ordering/dependency behavior,
and the no-network disabled adapter as relevant. Keep test adapters in-memory. Update
`docs/future-sync.md`, protocol README, and roadmap status if the contract or supported behavior
changes.
