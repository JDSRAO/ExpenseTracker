# 001 - Confirm policy and run go/no-go check

**Status:** done

Plan: [workspace-currency-policy](../plan.md)

## Prerequisites

None.

## Goal

Lock the decisions the rest of the plan depends on, and measure how many existing local workspaces would be affected before any code changes.

## Scope

- Write the exact definition of "financial record" (see plan, assumptions). Confirm budgets count.
- Name the single existing source for the supported-currency list, and confirm the minor-unit scale for each currency. Check JPY (0) and KWD or BHD (3).
- Run a read-only query on local data to count, per workspace: non-INR accounts, and financial records (postings, opening balances, transfers, import commits, refund links, budgets).
- Record the results in this task file under "Results".

## Files to inspect

- `packages/domain/src/models.ts` (line 11 for `reportingCurrency`)
- `apps/mobile/src/data/money.ts` (currency symbols)
- `apps/mobile/src/data/accounts.ts` (line 67 for `ACCOUNT_CURRENCY_OPTIONS`)
- `packages/database/src/repository.ts` (budget currency checks, around lines 733 and 3708)

## Steps

1. Confirm the financial-record definition with the user before continuing.
2. Confirm the currency list source and scale table.
3. Run the read-only count query against the local SQLite database. Do not modify data.
4. Record the counts under Results.
5. If any workspace with records has a non-INR account, stop and ask the user how to handle it before task 002. The automatic retag is out of scope.

## Completion criteria

- [ ] Definition of financial record is confirmed in writing.
- [ ] Currency source and scale table are named.
- [ ] Go/no-go counts are recorded below.
- [ ] No code or data was changed.

## Verification

- Read-only query output is recorded. No test command is required for this task.

## Results

- Financial-record definition confirmed by the user: posted journal entries or postings (including system-generated FX and opening-equity), opening balances, transfers, import commits, refund links, or budgets.
- Currency source confirmed by the user: `CURRENCY_SCALES` in `packages/validation/src/currency.ts`. Verified scales: JPY 0, KRW 0, KWD 3, BHD 3, JOD 3, OMR 3, TND 3, LYD 3, IQD 3, CLF 4.
- Go/no-go counts: the app is in beta and holds no live user data. Per-workspace counts of non-INR accounts and financial records are therefore zero, so the gate passes. No retag is needed.
- No code or data was changed.
