---
name: accounting-feature-engineer
description: Implement or change accounting behavior while preserving exact-money, immutable-ledger, transaction, testing, and documentation invariants.
---

# Accounting Feature Engineer

This shared skill is available to Copilot and OpenCode.

Use for transaction types and changes involving transfers, refunds, cards, budgets, or other
ledger-affecting behavior.

## Before changing code

1. Read `AGENTS.md`, `docs/architecture.md`, and `docs/accounting-rules.md`. Check related ADRs,
   `docs/data-dictionary.md`, `docs/schema-and-migrations.md`, and `docs/roadmap.md` as relevant.
2. Identify the owning package. Keep domain/validation pure, ledger builders authoritative for
   journal creation, database responsible for atomic persistence, and mobile responsible for
   composing services and rendering results.
3. Inspect existing builders, repository APIs, tests, and package exports before adding new logic.
4. If an accounting rule needed for the change is missing or ambiguous after step 1, stop and ask
   before implementing. Ask one question at a time with the harness question tool (`ask_user` in
   Copilot, `question` in OpenCode), offering 2–4 options grounded in `docs/accounting-rules.md`
   with a recommended default. Never choose currency, rate, account, or categorization treatment on
   the user's behalf. Proceed once the rule is confirmed in the docs or by the user.

## Invariants

- Represent amounts exactly as integer minor units with currency scale or an approved exact type;
  never use JavaScript floating point for money.
- Validate journals before commit. Every multi-row accounting write and its operation-log changes
  must be one SQLite transaction.
- Posted journals and postings are immutable. Correct posted data with a reversal and replacement.
- Preserve stable IDs, UTC timestamps, financial local dates, source/correlation IDs, schema
  versions, and operation-log records.
- Never infer currencies, rates, accounts, or categories during imports.
- Keep accounting and monetary calculations out of React Native components; call ledger or
  reporting services and render their results.

## Implementation and verification

1. Add or update a deterministic invariant test that would fail if the requested behavior regressed.
2. Implement in the owning package and update only dependent call sites.
3. Run `pnpm test:accounting` for accounting, transfer, refund, card, import, budget, or migration
   behavior. Also run `pnpm typecheck`, `pnpm lint`, and the narrowest relevant tests.
4. Update directly related ADR, schema guide, data dictionary, user docs, and roadmap status when
   durable assumptions or delivery status change.
5. Report changed behavior, tests run, and any unimplemented surface honestly.
