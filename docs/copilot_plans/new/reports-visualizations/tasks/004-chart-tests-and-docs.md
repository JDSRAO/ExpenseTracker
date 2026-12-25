# 004 - Add chart invariant and accessibility tests

**Status:** pending

## Goal

Complete deterministic validation and concise documentation for the report visualizations.

## Primitives

- Relative plan: [../plan.md](../plan.md)
- Prerequisite task: [003 - Integrate reports screen visuals](003-integrate-reports-screen.md)

## Verified files and packages to inspect

- Reporting, UI, and mobile test suites
- `packages/ui/src/primitives.ts`
- `apps/mobile/src/screens/ReportsScreen.tsx`
- `docs/architecture.md`
- `docs/accounting-rules.md`
- Existing data dictionaries or report documentation, if report contracts change

## Outcomes

- Verify exact values and chart ratios agree in reporting fixtures.
- Verify accessibility labels include title, currency, filters, exact values, and state.
- Verify narrow layouts and text scaling do not clip labels or controls.
- Verify light/dark themes and color-independent status.
- Update reporting presentation documentation or ADR content only if durable presentation
  assumptions change.
- Run the full relevant accounting and workspace verification commands.

## Tests

Run:

```text
pnpm --filter @expense/reporting test
pnpm --filter @expense/ui test
pnpm --filter @expense/mobile test
pnpm test:accounting
pnpm typecheck
pnpm lint
pnpm test
```

## Completion criteria

- All focused and workspace verification pass.
- No chart implies a financial calculation that reporting and ledger data do not support.
- Accessibility and state coverage are represented in tests or checked visual evidence.
- Documentation is consistent with the implemented presentation contracts.

## Documentation

- Update [architecture.md](../../../../architecture.md) if package ownership or data flow changes.
- Update [accounting-rules.md](../../../../accounting-rules.md) only if a financial interpretation
  changes.
- Update directly relevant report documentation, schema guides, or data dictionaries only for
  durable entities or contracts.
