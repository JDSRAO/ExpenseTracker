---
name: ledger-report-author
description: Define or implement correct ledger-derived reports and export adapters with reusable typed parameters.
---

# Ledger-Based Report Author

This shared skill is available to Copilot and OpenCode.

Use for reports, dashboard metrics, report parameters, and CSV/XLSX/PDF export behavior.

## Establish the report contract

Read `AGENTS.md`, `docs/architecture.md`, `docs/accounting-rules.md`, and
`docs/report-definitions.md`. Inspect `packages/ledger`, `packages/reporting`, related tests, and
existing export adapters.

## Rules

- Treat posted journal postings as financial authority. Derive balances and metrics from ledger
  services; do not query or trust mutable/copied balances.
- Put financial calculations in ledger/reporting packages, not React Native components.
- Reuse documented refund-date policy, posting sign convention, budget rules, and transfer/card
  exclusions. Do not silently invent report semantics.
- Keep report parameters serializable and reusable across export formats and future adapters.
- Preserve exact amounts and currency semantics; never use floating-point arithmetic for money.
- Include workspace, reporting period/currency, generated-at timestamp, and policy parameters where
  the established report contracts require them.

## Verify

Use deterministic ledger fixtures that exercise relevant edge cases: refunds, transfers, card
repayments, splits, date boundaries, and multiple currencies as applicable. Run the focused
reporting tests, `pnpm typecheck`, and `pnpm lint`. Update report definitions and user docs when
semantics or available exports change.
