# 005 - Add phased report charts

**Status:** pending

## Goal

Render chart views for existing report kinds while preserving report filtering and export behavior.

## Prerequisites

- [Main plan](../plan.md)
- [001 - Define navigation and report contracts](001-navigation-report-contracts.md)
- [004 - Build accessible report presentation](004-accessible-report-presentation.md)

## Scope

Core rollout:

- Cash flow grouped bars with exact income, expense, and net values;
- Category spending ranked bars or donut with exact percentage/value alternatives;
- Budget vs. actual progress bars with on-track/warning/exceeded text.

Later rollout:

- monthly/yearly comparison;
- account balances with assets/liabilities separated;
- net worth;
- payment modes;
- currency exposure.

Preserve existing staged filters, active-filter summary, export, and retry behavior.

## Verification and docs

- Run `pnpm --filter @expense/reporting test`.
- Run `pnpm --filter @expense/mobile test`.
- Run `pnpm --filter @expense/mobile typecheck`.
- Run `pnpm test:accounting`.

## Completion criteria

- Core report charts render from reporting-package rows.
- Multi-currency and mixed account values show explicit context.
- Every chart has exact text/table fallback.
- Existing report exports continue to use report values without chart-only state.
