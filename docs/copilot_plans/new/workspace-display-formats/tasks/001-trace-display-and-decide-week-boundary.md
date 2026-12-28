# 001 - Trace display paths and decide week boundary

**Status:** pending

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

_To be filled in when the task runs._
