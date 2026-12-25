# 002 - Add reusable report chart primitives

**Status:** pending

## Goal

Add reusable donut, budget progress, and account balance primitives to `@expense/ui`.

## Primitives

- Relative plan: [../plan.md](../plan.md)
- Prerequisite task: [001 - Define chart presentation contracts](001-chart-presentation-contracts.md)

## Verified files and packages to inspect

- `packages/ui/src/reportPresentation.tsx`
- `packages/ui/src/primitives.ts`
- `packages/ui/src/index.ts`
- `packages/ui/src/reportPresentation.test.tsx`, if present
- `packages/ui/src/primitives.test.ts`
- `@expense/ui`
- Existing `react-native-svg` usage

## Outcomes

- Add a report donut primitive that renders positive composition segments and exact labels.
- Add a report budget-progress primitive that:
  - accepts exact text and a capped visual ratio;
  - shows warning/exceeded/on-track text;
  - never uses color alone.
- Add an account-balance primitive that separates assets and liabilities.
- Preserve `ReportChartFrame`, `ReportExactTable`, and `chartSummaryAccessibilityLabel`.
- Reuse theme colors and spacing; do not add package-level financial arithmetic.

## Invariants

- Chart inputs contain exact display strings and ratios supplied by owners.
- Liabilities remain explicitly classified.
- Budgets cap the filled visual area at 100%.
- Exact values remain present even when a visual ratio is unavailable.
- Components expose a stable accessibility summary.

## Tests

Add focused UI tests for:

- donut exact legend and summary;
- budget 100% cap with exceeded exact text;
- asset/liability section separation;
- color-independent status text;
- existing bar chart and chart frame behavior.

Run:

```text
pnpm --filter @expense/ui test
pnpm --filter @expense/ui typecheck
pnpm --filter @expense/ui lint
```

## Completion criteria

- Shared primitives render deterministically from exact presentation inputs.
- Existing report chart consumers remain compatible.
- No floating-point money formatting or accounting calculation is added to UI.

## Documentation

Update `packages/ui/src/index.ts` exports and any directly relevant UI package documentation.
