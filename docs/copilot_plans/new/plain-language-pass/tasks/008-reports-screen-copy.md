# P0-008: Reports screen copy

**Status:** pending

**Plan:** [Full plain-language pass](../plan.md)

## Goal and scope

Replace report-specific terminology with plain language across reports-related screens.

## File references and current copy

| Screen | Line(s) | Current copy | Plain copy |
|---|---|---|---|
| ReportsScreen.tsx | ~15 | "Report period" | "Time period" |
| ReportsScreen.tsx | ~44 | "FX reconciliation report" | "Currency conversion report" |
| ReportsScreen.tsx | ~77 | "Import audit summary" | "Import summary" |
| ReportDetailScreen.tsx | ~12 | "FX rate used" | "Currency rate used" |
| ReportDetailScreen.tsx | ~33 | "Import block count" | "Blocked rows count" |

## Outcomes and invariants

- No report generation logic or data derivations are changed.
- Report parameters, filters, and calculations remain exactly the same.
- Only the copy describing reports changes.

## Verification and docs

- Run `pnpm --filter @expense/mobile test -- --grep "ReportsScreen"` — all tests pass.
- Run `pnpm --filter @expense/mobile test -- --grep "ReportDetailScreen"` — all tests pass.
- Run `pnpm typecheck` and `pnpm lint` — no new errors.
- Visually confirm on the running app that report copy uses plain language.

## Completion criteria

- All reports screen copy replacements are in place.
- No test failures introduced by the copy changes.
- Plan task marked `done`.