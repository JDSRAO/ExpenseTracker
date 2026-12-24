# 004 - Build accessible report presentation

**Status:** pending

## Goal

Create reusable chart and exact-text presentation primitives for Reports.

## Prerequisites

- [Main plan](../plan.md)
- [001 - Define navigation and report contracts](001-navigation-report-contracts.md)

## Scope

- Reuse `react-native-svg` and existing shared UI patterns.
- Provide exact-value text/table fallback for each chart.
- Preserve currency labels and signed asset/liability meaning.
- Provide chart labels, reading order, dynamic-text-compatible layout, and non-color status cues.
- Do not calculate money, exchange rates, account classifications, or budget values in React Native.

## Verification and docs

- Run `pnpm --filter @expense/ui test`.
- Run `pnpm --filter @expense/mobile test`.
- Run `pnpm --filter @expense/mobile typecheck`.

## Completion criteria

- One chart summary contract is reusable across report kinds.
- Exact amounts and currency context are visible in text fallback.
- Loading, empty, requires-data, and error states remain readable.
- A narrow-screen and large-text layout does not clip labels or values.
