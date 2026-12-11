# Export adapters and mobile flow

**Status:** pending

## Goal and scope
Implement offline XLSX/PDF adapters and a mobile export/share workflow.

## Dependencies and files to inspect
Depends on `001-export-format-and-library-decision` and stable reporting contract.

## Outcomes and invariants
Generate workbook/PDF from report DTOs, preserve exact values and filter metadata, handle no data and file/share failures, and expose progress/cancellation where supported.

## Verification and docs
Add deterministic adapter tests and platform-level smoke checks; run relevant package/mobile tests, `pnpm typecheck`, `pnpm lint`, and `pnpm build`. Update export guide.

## Completion criteria
Exported totals and filters match the source report and users receive clear success/failure feedback.

