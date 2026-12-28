# 003 - Build the presets and the shared formatter

**Status:** done

Plan: [workspace-display-formats](../plan.md)

## Prerequisites

- [002 - Replace locale with display formats in the data layer](002-replace-locale-with-display-formats.md)

## Goal

One pure formatter that takes a workspace's display formats and returns display strings. Every screen uses it. Stored values are never changed.

## Scope

- Replace the currency-keyed grouping in `apps/mobile/src/data/money.ts` (lines 60–66) with the workspace number preset.
- Add date formatting for the three date options and the first-day-of-week helper for calendars.
- Keep export and import formats fixed (ISO dates, `.` decimal).
- Search for direct `toLocaleString`, `toLocaleDateString`, and `Intl.` calls and route them through the formatter.

## Files to inspect

- `apps/mobile/src/data/money.ts`
- Call sites recorded in task 001
- `packages/import-export` formatting code (to confirm it stays fixed)

## Test first

Add failing tests:

1. Indian preset: `123456.78` → `1,23,456.78`. Minor units are unchanged.
2. International preset: `123456.78` → `123,456.78`.
3. European preset: `123456.78` → `123.456,78`.
4. Zero-decimal currency (JPY) and three-decimal currency (KWD) render with the correct decimals.
5. Date formats render `DD/MM/YYYY`, `MM/DD/YYYY`, and `YYYY-MM-DD` correctly for the same date.
6. Export output for the same workspace still uses ISO dates and `.` decimal.

Run and confirm failure:

```powershell
pnpm --filter @expense/mobile test
pnpm --filter @expense/import-export test
```

## Steps

1. Write the failing tests.
2. Implement the formatter as a pure function.
3. Route the call sites through it.
4. Re-run the tests until they pass.
5. Run `pnpm --filter @expense/mobile typecheck` and `pnpm --filter @expense/mobile lint`.

## Completion criteria

- [x] Tests written first and then pass.
- [x] No direct locale formatting remains in screens.
- [x] Export and import are unchanged.

## Results

- Agent: Accounting Feature Engineer (worker `c7187896-fe75-48f8-98db-b0472256af49`), with one same-task follow-up for date routing.
- Added `apps/mobile/src/data/displayFormat.ts`: pure `formatMinorAmount` (indian, international, european; JPY scale 0, KWD scale 3), `formatCalendarDate`, `displayCalendarDate` (returns the raw stored string on malformed input), and `firstDayOfWeekIndex`. Money formatting in `money.ts` delegates to it.
- Screens route read-only dates through the workspace `dateFormat`. Inputs, pickers, and logic values stay ISO.
- Export/import unchanged (`packages/import-export/src/import-export.test.ts`).
- Validation (orchestrator rerun): `pnpm --filter @expense/mobile typecheck` exit 0; `pnpm --filter @expense/mobile test` 37/37 files passed; `pnpm --filter @expense/mobile lint` exit 0; `pnpm --filter @expense/import-export test` exit 0.
- Open items: transaction section titles now show numeric dates (for example "Wed, 23/12/2026"), a visible change to confirm. `formatCalendarDate` does not check days per month (for example "2026-02-30" formats). The minus sign is U+2212.

## Verification

- `pnpm --filter @expense/mobile test` passes.
- `pnpm --filter @expense/import-export test` passes.
- `pnpm --filter @expense/mobile lint` passes.
