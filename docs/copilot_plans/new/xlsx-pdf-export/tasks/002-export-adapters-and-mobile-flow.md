# Export adapters and mobile flow

**Status:** pending

**Plan:** [XLSX and PDF export](../plan.md)

## Goal and scope
Implement offline XLSX/PDF adapters and a mobile export/share workflow.

## Dependencies and files to inspect
Depends on `001-export-format-and-library-decision` and stable reporting contract.

**Prerequisite task files:** [001 - Export format decision](001-export-format-and-library-decision.md); [001 - Report coverage and parameters](../../../completed/advanced-reports-dashboard/tasks/001-report-coverage-and-parameters.md).

## Outcomes and invariants
Generate workbook/PDF from report DTOs, preserve exact values and filter metadata, handle no data and file/share failures, and expose progress/cancellation where supported.

## Verification and docs
Add deterministic adapter tests and platform-level smoke checks. Run
`pnpm --filter @expense/import-export test`, `pnpm --filter @expense/reporting test`,
`pnpm --filter @expense/mobile test`, `pnpm typecheck`, `pnpm lint`, and `pnpm build`. Update
export guide.

## Completion criteria
Exported totals and filters match the source report and users receive clear success/failure feedback.

