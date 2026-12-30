# 001 - Define funding contracts

**Status:** pending

**Plan:** [Savings Goal Funding](../plan.md)

## Goal

Define exact domain types and invariants for goal allocation-only operations and compound income or
transfer funding.

## Primitives

- No prerequisites.

## Scope

Inspect [domain models](../../../../../packages/domain/src/models.ts), [primitives](../../../../../packages/domain/src/primitives.ts),
and [existing goal tests](../../../../../packages/domain/src/models.test.ts).

Add typed funding kinds and event contracts for:

- `ALLOCATION_INCREASE`
- `ALLOCATION_DECREASE`
- `INCOME_FUNDED`
- `TRANSFER_FUNDED`
- `CORRECTION_OFFSET`
- `ARCHIVE_RELEASE`

Funding events must carry stable IDs, workspace/goal IDs, exact amount/currency/scale, event kind,
UTC timestamps, optional linked account/transaction/journal IDs, financial date, operation and
correlation metadata, and idempotency key.

Define compound command inputs for allocation-only, income, and transfer funding. The command must
not infer a currency, account, category, or exchange rate.

## Invariants

- Target amount and allocation use the linked account currency and scale.
- Allocation is non-negative and cannot exceed target.
- Allocation increase cannot exceed shared-account available capacity.
- Allocation decrease cannot be negative.
- Compound income and transfer amounts are positive exact minor units.
- Transfer source and destination are distinct asset accounts.
- Cross-currency goal funding is rejected.
- Funding event history is append-only.

## Test-first step

Add or update a domain test proving allocation limits and funding contract invariants in
`packages/domain/src/models.test.ts`.

Run before implementation:

```powershell
pnpm --filter @expense/domain test
```

It must fail because the funding contracts do not yet exist.

## Verification

- `pnpm --filter @expense/domain test`
- `pnpm --filter @expense/domain typecheck`
- `pnpm --filter @expense/domain lint`

## Completion criteria

- Funding kinds and compound command types compile.
- Exact-money validation rejects invalid currencies, scales, and amounts.
- No UI or database package is required to calculate contract invariants.

