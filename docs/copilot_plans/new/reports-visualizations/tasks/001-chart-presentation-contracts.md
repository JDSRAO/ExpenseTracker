# 001 - Define chart presentation contracts

**Status:** pending

## Goal

Add reporting-owned presentation data for category composition, account bars, and budget bars
without changing ledger or accounting behavior.

## Primitives

- Relative plan: [../plan.md](../plan.md)
- Prerequisite task: none

## Verified files and packages to inspect

- `packages/reporting/src/index.ts`
- `packages/reporting/src/reporting.test.ts`
- `packages/ledger/src/reports.ts`
- `apps/mobile/src/screens/ReportsScreen.tsx`
- `@expense/reporting`
- `@expense/ledger`

## Outcomes

- Define presentation contracts or reusable helpers that produce:
  - exact category composition rows;
  - at most one exact `Other` presentation row for more than five positive category rows, using
    the smallest rows after retaining the four largest positive rows;
  - asset/liability account sections;
  - positive outstanding labels or signed exact values with classification metadata;
  - budget ratios capped for visual use while exact values remain separate.
- Keep existing report ratios and report envelopes backward compatible.
- Reject or suppress misleading donut data for fewer than two positive composition rows.
- Never calculate money in React Native or introduce JavaScript floating-point arithmetic.
- Keep refund policy and reporting-currency context in report parameters.

## Invariants

- Totals remain equal to the reporting result before presentation-only aggregation.
- `Other` contains no duplicate category row.
- Negative and zero category values do not become composition slices.
- Account liabilities remain distinguished from assets.
- Budget visual ratios use exact source values and cannot exceed 100%.

## Tests

Add focused deterministic reporting tests for:

- category composition and `Other` aggregation;
- no composition rows for one, zero, or negative category result;
- asset/liability account grouping;
- budget cap and exceeded state;
- mixed-currency reporting context.

Run:

```text
pnpm --filter @expense/reporting test
pnpm --filter @expense/reporting typecheck
pnpm --filter @expense/reporting lint
pnpm test:accounting
```

## Completion criteria

- Reporting tests pass.
- Existing ReportKind values and report envelopes remain unchanged.
- No UI package or mobile code is required to perform financial aggregation.

## Documentation

Update [accounting-rules.md](../../../../accounting-rules.md) only if chart presentation exposes a
new financial interpretation; otherwise document the presentation contract in reporting source
comments and package tests.
