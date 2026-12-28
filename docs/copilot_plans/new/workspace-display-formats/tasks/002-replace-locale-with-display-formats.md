# 002 - Replace locale with display formats in the data layer

**Status:** pending

Plan: [workspace-display-formats](../plan.md)

## Prerequisites

- [001 - Trace display paths and decide week boundary](001-trace-display-and-decide-week-boundary.md)

## Goal

Store the three display format fields per workspace and remove `locale`, using a numbered additive migration that maps existing values first.

## Scope

- `packages/domain/src/models.ts`: replace `locale` (line 12) with `dateFormat`, `numberFormat`, `firstDayOfWeek`.
- `packages/validation/src/records.ts` (line 77): validate the three fields. Remove the `locale` requirement.
- `packages/database/src/types.ts` (line 242) and `packages/database/src/repository.ts` (line 455): replace the default locale with format defaults.
- New numbered migration in `@expense/database`:
  - add the three columns
  - map existing `locale` values using the rules in the plan
  - drop `locale` only after the mapping is verified in the same migration
- `apps/mobile/src/data/sqliteRepository.ts` (lines 440, 520): creation uses the format defaults for the currency.
- Update the fixtures in `packages/database/src/__tests__/repository.test.ts` (lines 101, 750, 1971).

## Files to inspect

- `packages/database/src/` migrations directory (find the latest migration number)
- `docs/` schema guide and data dictionary (updated in task 005 or here if it changes the schema)

## Test first

Add failing tests in `packages/database/src/__tests__/repository.test.ts`:

1. A workspace created with no format input gets the defaults for its currency.
2. Migration of an existing `en-IN` workspace yields Indian preset, DD/MM/YYYY, Monday.
3. Migration of an existing `en-US` workspace yields International preset, MM/DD/YYYY, Sunday.
4. Unknown locale yields the confirmed fallback.
5. Invalid format values are rejected by validation.

Run and confirm failure:

```powershell
pnpm --filter @expense/database test
```

## Steps

1. Write the failing tests.
2. Add the domain and validation changes.
3. Add the numbered migration with the mapping before the drop.
4. Update the fixtures that use `locale`.
5. Run `pnpm --filter @expense/database test`, `pnpm --filter @expense/validation test`, and `pnpm --filter @expense/database typecheck`.
6. Update the data dictionary and schema guide for the changed columns.

## Completion criteria

- [ ] Tests written first and then pass.
- [ ] Migration maps before it drops and is additive in numbering.
- [ ] Fixtures updated.
- [ ] No amounts or transaction dates were modified by the migration.

## Verification

- `pnpm --filter @expense/database test` passes.
- `pnpm --filter @expense/validation test` passes.
- `pnpm test:accounting` passes (migration must not change accounting behavior).
