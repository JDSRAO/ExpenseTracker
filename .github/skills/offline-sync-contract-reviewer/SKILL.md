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

## Resolve open contract decisions

When a retry, ordering, bootstrap, rejection, or conflict rule is unspecified and changes financial
outcomes:

- Explore the sync contracts, tests, and docs first. Ask only what they cannot answer.
- Ask one question at a time with the harness question tool (`ask_user` in Copilot, `question` in
  OpenCode), and wait for each answer before asking the next.
- Offer 2–4 concrete options grounded in the current contract, mark the safest option as the
  default, and rely on the tool's free-text answer for anything else.
- Never choose last-write-wins, timestamp overwrite, or silent discard for posted finance data on
  the user's behalf; ask.
- Stop once the consequential rules are resolved or the user declines to answer, then record any
  remaining gaps in the contract documentation.

## Verify

Add deterministic tests for idempotent retries, conflict outcomes, ordering/dependency behavior,
and the no-network disabled adapter as relevant. Keep test adapters in-memory. Update
`docs/future-sync.md`, protocol README, and roadmap status if the contract or supported behavior
changes.
