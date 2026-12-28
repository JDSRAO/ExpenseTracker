# 001 - Trace display paths and decide week boundary

**Status:** done

Plan: [workspace-display-formats](../plan.md)

## Prerequisites

None.

## Goal

Find every place dates and amounts are displayed, confirm the weekly budget boundary decision with the user, and confirm the creation defaults and the migration mapping for unknown locale values.

## Scope

- List all display call sites: `toLocaleString`, `Intl.*`, `toLocaleDateString`, and the `money.ts` formatter.
- Confirm how `locale` is stored (column or serialized record) for the migration.
- First-day-of-week decision: option (a), display-only; weekly budgets keep Monday. Confirmed by the user. Option (b) is not chosen.
- Confirm the creation defaults per currency and the unknown-locale mapping.

## Files to inspect

- `apps/mobile/src/data/money.ts` (lines 60–66)
- `packages/ledger/src/budgets.ts` (line 51, `resolveBudgetPeriod`)
- `packages/database/src/repository.ts` (line 455, default locale)
- `packages/validation/src/records.ts` (line 77)

## Steps

1. Run `grep` for `toLocaleString`, `toLocaleDateString`, and `Intl.` under `apps/mobile/src` and `packages`. Record each call site in the Results section.
2. Confirm how `locale` is persisted.
3. Record the week-boundary decision as (a), already confirmed by the user.
4. Record the confirmed defaults and mapping.

## Completion criteria

- [ ] Call-site list recorded.
- [ ] Week-boundary decision recorded as (a).
- [ ] Creation defaults and unknown-locale mapping confirmed.

## Verification

- Search output recorded. No test command is required for this task.

## Results

**Status:** done (verified by search, 2026-12-28)

### Display call sites (value formatting)

- `apps/mobile/src/data/money.ts:64-65`: grouping chosen by currency (`INR` → `en-IN`, else `en-US`). This is the only value-formatting site to replace.
- `apps/mobile/src/components/CurrencyPicker.tsx:18-24`: `Intl.DisplayNames`/`Intl.NumberFormat` used for currency names and scale. Not amount display; left as is.
- No `toLocaleDateString` or `toLocaleTimeString` calls found under `apps/mobile/src` or `packages`. Dates are not locale-formatted today.
- `localeCompare` calls (sorting in `query.ts`, `sqliteRepository.ts`, `reporting`, `import-export`, `entryForm.ts`) are collation only, not display formatting. Not changed.

### `locale` persistence

- A SQL column on `workspaces` (`packages/database/src/migrations.ts:48`), read/written by `packages/database/src/repository.ts:467` (default `en-US`) and `apps/mobile/src/data/sqliteRepository.ts:442, 526` (hardcoded `en-IN`).
- Domain: `packages/domain/src/models.ts:12`. Types: `packages/database/src/types.ts:242`. Validation: `packages/validation/src/records.ts:77`.
- Test fixtures using `locale: "en-IN"`: `packages/database/src/__tests__/repository.test.ts:102, 779, 2000`.
- Latest existing migration is `version: 13` (`packages/database/src/migrations.ts:577`), so the new migration is `version: 14`.

### Decisions

- **Week boundary:** option (a). First day of week is display-only. Weekly budgets keep Monday (`packages/ledger/src/budgets.ts:51`). Confirmed by the user.
- **Creation defaults (confirmed by the user):**
  - `INR` → Indian preset, `DD/MM/YYYY`, Monday
  - `USD` → International preset, `MM/DD/YYYY`, Sunday
  - all other currencies → European preset, `DD/MM/YYYY`, Monday
- **Unknown-locale migration fallback (confirmed by the user):** any value other than `en-IN` or `en-US` → International preset, `YYYY-MM-DD`, Monday.
- **Migration mapping:** `en-IN` → Indian, `DD/MM/YYYY`, Monday; `en-US` → International, `MM/DD/YYYY`, Sunday.

### Documentation audit

- Task 001 changes no product behavior or docs. Schema guide and data dictionary are updated in task 002, which changes the schema.

### Completion criteria

- [x] Call-site list recorded.
- [x] Week-boundary decision recorded as (a).
- [x] Creation defaults and unknown-locale mapping confirmed.
