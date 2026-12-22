# 001 - Define goal and progress contracts

**Status:** done

Plan: [Savings allocations and debt goals](../plan.md)

## Goal and scope

Define domain, validation, and service contracts for savings allocations and debt payoff goals.

## Prerequisites and verified files

No prerequisites. Inspect `packages/domain/src/models.ts`, `packages/validation/src/records.ts`, `packages/ledger/src/balances.ts`, `packages/reporting/src/index.ts`, and `docs/accounting-rules.md`.

## Outcomes and invariants

- Savings goal links one same-currency asset account; multiple goals may share an account.
- Store allocations as exact `amountMinor` values and require new/revised totals not to exceed current ledger-derived balance.
- Preserve existing allocations after outflows and expose shortfall; archive releases allocation without ledger posting.
- Debt goal links one same-currency liability, snapshots starting normalized balance, and accepts target balance from zero through starting balance.
- Debt progress derives from current liability balance versus baseline and reflects all postings, including charges, fees, and interest; no goal operation creates/mutates a journal.
- Validate workspace, currency, classification, financial date, target, and account state without floating-point money.

## Tests and documentation

Add deterministic tests in the owning domain/validation/ledger/reporting packages, creating focused tests where no suite exists. Run `pnpm --filter @expense/domain test`, `pnpm --filter @expense/validation test`, `pnpm --filter @expense/ledger test`, `pnpm --filter @expense/reporting test`, `pnpm test:accounting`, `pnpm typecheck`, and `pnpm lint`. Update accounting/report definitions only if durable assumptions change.

## Completion criteria

Contract tests cover allocation boundaries, shortfalls, liability regressions, unsupported currencies/accounts, and zero/credit debt states.

## Executed verification evidence

- `pnpm --filter @expense/domain test`: 1 test passed.
- `pnpm --filter @expense/validation test`: 5 tests passed.
- `pnpm --filter @expense/ledger test`: 24 tests passed.
- `pnpm --filter @expense/reporting test`: 8 tests passed.
- Deterministic task coverage supports AC-01 through AC-03.
