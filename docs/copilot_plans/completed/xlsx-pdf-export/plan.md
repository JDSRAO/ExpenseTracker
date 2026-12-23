# XLSX and PDF export

**Status:** completed

## Goal and user value
Export reports and transaction data to useful offline spreadsheet and PDF files.

## Scope and exclusions
Include XLSX/PDF generation, report parameters, safe local file sharing, and failure recovery. Exclude cloud sharing and unsupported document formats.

## Current behavior and architecture
CSV, XLSX, and PDF exports are implemented over the reporting package DTO. Keep serializers in
import-export/reporting boundaries, not in UI calculations.

## Flow, invariants, and risks
Select report/range/filters/format, preview summary, create local file, share/save, and report errors/empty data. Preserve currency, filter summary, generated timestamp, and exact minor-unit values. Risk: lossy formatting.

## Decisions and acceptance
Choose maintained Expo-compatible libraries after checking platform support/licensing. Acceptance: export totals match source report and file errors are explicit.

The approved format, library, layout, and failure contract is documented in
[Export formats](../../../export-formats.md).

## Tasks and dependencies
1. [001 - Export format decision](tasks/001-export-format-and-library-decision.md) — depends on report contract; prerequisite task files: [001 - Report coverage and parameters](../../completed/advanced-reports-dashboard/tasks/001-report-coverage-and-parameters.md).
2. [002 - Export adapters and mobile flow](tasks/002-export-adapters-and-mobile-flow.md) — depends on [001 - Export format decision](tasks/001-export-format-and-library-decision.md); prerequisite task files: [001 - Export format decision](tasks/001-export-format-and-library-decision.md), [001 - Report coverage and parameters](../../completed/advanced-reports-dashboard/tasks/001-report-coverage-and-parameters.md).


3. [003 - Complete and archive plan](tasks/003-complete-and-archive-plan.md) — final status audit and archive gate; depends on [001 - Export format decision](tasks/001-export-format-and-library-decision.md) and [002 - Export adapters and mobile flow](tasks/002-export-adapters-and-mobile-flow.md).

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Export totals match the source report and file errors are explicit. | [001 - Export format decision](tasks/001-export-format-and-library-decision.md); [002 - Export adapters and mobile flow](tasks/002-export-adapters-and-mobile-flow.md) | Verification sections: [001 - Export format decision verification](tasks/001-export-format-and-library-decision.md#verification-and-docs); [002 - Export adapters and mobile flow verification](tasks/002-export-adapters-and-mobile-flow.md#verification-and-docs). |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Acceptance criteria map to task files and their verification steps.
- [x] Task links resolve, dependencies agree, and the task graph is acyclic.
- [x] Risks and recovery concerns are visible; unresolved decisions remain explicit.
