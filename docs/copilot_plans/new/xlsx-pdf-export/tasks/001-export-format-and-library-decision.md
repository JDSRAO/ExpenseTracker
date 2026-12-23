# Export format decision

**Status:** pending

**Plan:** [XLSX and PDF export](../plan.md)

## Goal and scope
Specify workbook/PDF layout and select supported offline generation libraries.

## Dependencies and files to inspect
Depends on stable report parameters/results. Inspect `packages/reporting`, `packages/import-export`, mobile platform support, and package licensing/security policies.

**Prerequisite task files:** [001 - Report coverage and parameters](../../../completed/advanced-reports-dashboard/tasks/001-report-coverage-and-parameters.md).

## Outcomes and invariants
Record format versions, amount/currency columns, dates, filters, timestamp, empty reports, large-data limits, supported Android/iOS behaviors, and failure messages. Do not convert money through floating point.

## Verification and docs
Prototype only enough to validate library/platform APIs; document decision and commands. No dependency is added until this decision is approved.

## Completion criteria
Approved format and library decisions are recorded with no unresolved precision or platform compatibility gaps.

