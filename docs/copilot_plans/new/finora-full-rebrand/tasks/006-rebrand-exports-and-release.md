**Status:** pending

# 006 - Rebrand Exports and Release Metadata

[Back to plan](../plan.md)

## Prerequisites

- [001 - Define the Finora Brand Contract](001-define-finora-brand-contract.md)
- [002 - Create Reusable Finora Brand Assets](002-create-finora-brand-assets.md)

## Goal

Replace outward-facing old-product branding and prepare app-store/privacy/release content without
changing exported financial data or backup compatibility.

## Files and packages to inspect

- [import-export/src/index.ts](../../../../../packages/import-export/src/index.ts)
- [export-formats.md](../../../../../docs/export-formats.md)
- [backup-and-restore.md](../../../../../docs/backup-and-restore.md)
- [SettingsScreen.tsx](../../../../../apps/mobile/src/screens/SettingsScreen.tsx)
- [README.md](../../../../../README.md)

## Test-first step

Update export metadata fixtures and brand-copy assertions before implementation. The invariant is
that XLSX/PDF headings, author fields, and share copy say Finora while backup format IDs remain
backward-compatible unless a separate approved compatibility change exists.

Run `pnpm --filter @expense/import-export test` before implementation and confirm the new assertions
fail under the old “Expense Tracker” metadata.

## Outcomes

- Replace visible export author, heading, footer, About, and share copy with Finora.
- Preserve existing on-wire backup format identifiers and restore compatibility.
- Prepare app-store name/short-description/tagline copy and screenshot layout guidance.
- Document privacy/offline capabilities and avoid unsupported cloud/bank-sync claims.
- Add release metadata and a package rename risk checklist.

## Verification

- `pnpm --filter @expense/import-export test`
- `pnpm test:accounting`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- No unintended old public name remains in outward-facing UI/export copy.
- Export fixtures prove data and format compatibility.
- App-store copy matches implemented capabilities.
