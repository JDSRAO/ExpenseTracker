# Workspace Display Formats

**Status:** planned

## Goal

Each workspace has its own display formats: date format, number grouping preset, and first day of week. These replace the stored `locale` setting entirely, so users have one clear place to change how values look.

## User value

Users see dates and numbers in the layout they expect. There is one set of format options in workspace settings, not two overlapping settings.

## Scope

- Replace `Workspace.locale` (`packages/domain/src/models.ts:12`) with three display format fields: `dateFormat`, `numberFormat`, `firstDayOfWeek`.
- Date format options: `DD/MM/YYYY`, `MM/DD/YYYY`, `YYYY-MM-DD`.
- Number format presets:
  - Indian: `1,23,456.78`
  - International: `123,456.78`
  - European: `123.456,78`
  Presets avoid combining grouping and decimal toggles.
- First day of week: Sunday or Monday. Display only (see decision below).
- A "Formats" section in `apps/mobile/src/screens/WorkspaceSettingsScreen.tsx` with a live preview of a sample date and amount.
- Creation defaults: a new workspace gets defaults chosen from its currency (for example INR → Indian preset, DD/MM/YYYY, Monday). The exact mapping is confirmed in task 001.
- Existing `locale` values map in a numbered, additive migration:
  - `en-IN` → Indian preset, DD/MM/YYYY, Monday
  - `en-US` → International preset, MM/DD/YYYY, Sunday
  - any other value → International preset, YYYY-MM-DD, Monday (confirmed in task 001)
- The formatter in `apps/mobile/src/data/money.ts` (lines 60–66) reads the workspace's number preset instead of choosing grouping by currency.

## Exclusions

- Formats never change stored amounts, transaction dates, or the ledger.
- Import parsing keeps its explicit import format. Import never infers format from the workspace.
- CSV and report machine exports keep ISO dates and `.` as the decimal separator.
- No new currency or FX behavior. Currency is in [workspace-currency-policy](../../completed/workspace-currency-policy/plan.md).
- Weekly budget boundaries are not changed by this plan (see decision below).
- Time zone and language/translation are out of scope.

## Decisions

- **First day of week and weekly budgets (decided: option a).** Weekly budgets are bounded by `resolveBudgetPeriod` in `packages/ledger/src/budgets.ts`, which hardcodes Monday start. First day of week is display-only in calendars and date pickers. Weekly budget periods keep their Monday boundary, and the budget screen shows the actual date range so the difference is visible. Option (b), tying budget boundaries to the setting, was not chosen; it would change past budget results and would need a migration and its own ADR.
- **Locale removal.** `locale` is removed from the domain, the validation (`packages/validation/src/records.ts:77`), and the database type (`packages/database/src/types.ts:242`). It is not kept as a default source.

## Current behavior (verified)

- `locale` is required by validation: `packages/validation/src/records.ts:77`.
- Database default locale is `en-US`: `packages/database/src/repository.ts:455`.
- Mobile creation hardcodes `en-IN` and UTC: `apps/mobile/src/data/sqliteRepository.ts:440` and `:520`.
- Grouping is chosen by currency: `apps/mobile/src/data/money.ts:60-66`.
- Weekly budget boundary is Monday: `packages/ledger/src/budgets.ts:51` (`resolveBudgetPeriod`).
- Test fixtures using `locale: "en-IN"`: `packages/database/src/__tests__/repository.test.ts` lines 101, 750, 1971.

## Proposed architecture and ownership

- **Domain (`@expense/domain`):** format types (`DateFormat`, `NumberFormatPreset`, `FirstDayOfWeek`) and the workspace fields.
- **Validation (`@expense/validation`):** validates the three fields and rejects unknown values.
- **Database (`@expense/database`):** numbered additive migration that adds the three columns, maps `locale`, and drops `locale` in the same migration only after the mapping is verified by a test.
- **Formatter (`apps/mobile/src/data/`):** one pure formatter function that takes a workspace's formats and returns display strings. It does not change amounts. It is the only place display formatting happens.
- **Reporting/import-export:** unchanged. These keep their machine formats.

## Data flow

Workspace settings → save formats → database update (with operation log) → formatter reads formats from the active workspace → screens render through the formatter.

## UX flow and states

- **Formats section:** three controls (date format, number format, first day of week), each as a radio group with text labels. A preview line shows a sample date and amount.
- **Loading:** text state while settings load.
- **Error:** save fails, the previous format stays, and the error explains that nothing changed.
- **Success:** preview and all screens update.
- **Weekly budget note:** when first day of week is Sunday, the budget screen states that weekly budgets still run Monday to Sunday and shows the actual range.

## Risks and mitigations

- **Migration drops data:** the migration maps before dropping, with a test using an existing `en-IN` workspace and a test for unknown locale values.
- **Inconsistent display:** all screens must use the formatter. Task 003 includes a search for direct `toLocaleString` and `Intl` calls to confirm.
- **Existing tests assert old formatting:** updated in task 003, listed by name.

## Privacy, offline, and accessibility

- Local-only. No network calls.
- Controls are radio groups with text labels, not color alone. Preview is announced to screen readers.

## Sequencing

This plan starts after [workspace-currency-policy](../../completed/workspace-currency-policy/plan.md) is completed, because both touch `WorkspaceSettingsScreen.tsx` and `money.ts`.

## Ordered tasks

1. [001 - Trace display paths and decide week boundary](tasks/001-trace-display-and-decide-week-boundary.md). Depends on: none.
2. [002 - Replace locale with display formats in the data layer](tasks/002-replace-locale-with-display-formats.md). Depends on: 001.
3. [003 - Build the presets and the shared formatter](tasks/003-presets-and-shared-formatter.md). Depends on: 002.
4. [004 - Formats settings UI](tasks/004-formats-settings-ui.md). Depends on: 002, 003.
5. [005 - Verify and archive plan](tasks/005-verify-and-archive-plan.md). Depends on: 001–004.

## Acceptance criteria and traceability

| ID | Criterion | Tasks | Verification |
| --- | --- | --- | --- |
| AC-B1 | Each workspace stores date format, number preset, and first day of week. | 002 | `pnpm --filter @expense/database test` |
| AC-B2 | `locale` is removed; existing `en-IN` and `en-US` workspaces map to the expected formats. | 002 | Migration test on existing data shapes |
| AC-B3 | Formats never change stored amounts or dates. | 003 | Formatter test asserting minor-unit values unchanged |
| AC-B4 | Indian, International, and European presets render correct grouping and decimals. | 003 | Formatter tests, `pnpm --filter @expense/mobile test` |
| AC-B5 | Export and import paths keep their fixed machine formats. | 003 | Existing import-export tests, `pnpm --filter @expense/import-export test` |
| AC-B6 | Weekly budget boundaries are unchanged; the UI shows the actual range. | 001, 004 | Ledger test, `pnpm --filter @expense/ledger test` |
| AC-B7 | Formats section has text labels, a preview, and visible error and success states. | 004 | Mobile tests |
| AC-B8 | No direct locale-based formatting remains in screens. | 003 | Search checked in task 003 |

Full validation before archive: `pnpm test:accounting`, `pnpm typecheck`, `pnpm lint`.
