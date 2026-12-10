# Copilot repository instructions

- Read `AGENTS.md`, `docs/architecture.md`, and `docs/accounting-rules.md` before changing finance code.
- Keep React Native components free of accounting and monetary calculations. Call ledger/report
  services and render their results.
- Never store or calculate money with JavaScript floating-point values. Use `amountMinor` plus
  currency scale or an approved exact decimal/rational type.
- Posted journals and postings are immutable. Correct them with a reversal and replacement.
- Every multi-row accounting write runs in one SQLite transaction; validate journal balance before
  commit.
- Preserve stable IDs, UTC timestamps, source/correlation IDs, schema versions, and operation-log
  records.
- Run `pnpm test:accounting` for any accounting, transfer, refund, card, import, budget, or migration
  behavior change. Add a deterministic invariant test.
- Update the relevant ADR, schema guide, data dictionary, and roadmap status when assumptions or
  durable entities change.
- Do not add a UI control that only looks functional. A control must work, explain its disabled
  reason, or be omitted.
