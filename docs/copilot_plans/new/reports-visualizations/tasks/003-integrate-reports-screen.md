# 003 - Integrate reports screen visuals

**Status:** pending

## Goal

Compose category, budget, and account visualizations into the existing selected-report experience.

## Primitives

- Relative plan: [../plan.md](../plan.md)
- Prerequisite task: [002 - Add reusable report chart primitives](002-reusable-chart-primitives.md)

## Verified files and packages to inspect

- `apps/mobile/src/screens/ReportsScreen.tsx`
- `apps/mobile/src/screens/ReportsScreen.test.tsx`
- `apps/mobile/src/data/types.ts`
- `@expense/mobile`
- Existing filter and export behavior

## Outcomes

- Keep one selected report and one report output card.
- Render:
  - a donut for eligible category-spending reports;
  - progress bars for budget-versus-actual;
  - asset/liability bars for account balances;
  - the existing bar fallback for cash flow.
- Keep exact report values and filter/currency context visible.
- Preserve platform export behavior and existing loading/error/no-data/requires-data states.
- Do not calculate or infer account, currency, refund, or budget values in mobile code.

## Invariants

- Account balances never calculate net worth.
- Liability rows use outstanding/debt labels.
- Category composition and exact totals come from reporting presentation data.
- Budget visuals never hide exceeded/remaining exact values.
- Non-web export behavior remains unchanged.

## Tests

Extend `ReportsScreen.test.tsx` for:

- category donut presentation and exact legend;
- budget progress presentation and status text;
- account asset/liability presentation;
- no chart on empty, requires-data, loading, or error states;
- mixed-currency context and exact values;
- existing report selection and filters remain intact.

Run:

```text
pnpm --filter @expense/mobile test
pnpm --filter @expense/mobile typecheck
pnpm --filter @expense/mobile lint
```

## Completion criteria

- The selected report visibly uses the intended chart type.
- Existing report filtering and export tests pass.
- Mobile presentation contains no money calculation.

## Documentation

Update directly relevant report-screen comments only; do not edit roadmap status.
