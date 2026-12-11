# XLSX and PDF export

**Status:** planned

## Goal and user value
Export reports and transaction data to useful offline spreadsheet and PDF files.

## Scope and exclusions
Include XLSX/PDF generation, report parameters, safe local file sharing, and failure recovery. Exclude cloud sharing and unsupported document formats.

## Current behavior and architecture
CSV export exists; `docs/report-definitions.md` states XLSX/PDF are future adapters over the report contract. Keep serializers in import-export/reporting boundaries, not in UI calculations.

## Flow, invariants, and risks
Select report/range/filters/format, preview summary, create local file, share/save, and report errors/empty data. Preserve currency, filter summary, generated timestamp, and exact minor-unit values. Risk: lossy formatting.

## Decisions and acceptance
Choose maintained Expo-compatible libraries after checking platform support/licensing. Acceptance: export totals match source report and file errors are explicit.

## Tasks and dependencies
1. `001-export-format-and-library-decision` — depends on report contract.
2. `002-export-adapters-and-mobile-flow` — depends on task 1.

