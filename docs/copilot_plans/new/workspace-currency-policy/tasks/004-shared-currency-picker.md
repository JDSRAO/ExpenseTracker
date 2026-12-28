# 004 - Build the shared currency picker

**Status:** pending

Plan: [workspace-currency-policy](../plan.md)

## Prerequisites

- [001 - Confirm policy and run go/no-go check](001-confirm-policy-and-go-no-go.md). It names the currency list source and scale table.

## Goal

One reusable picker used by workspace creation and workspace settings.

## Scope

- Radio group for INR, USD, EUR as quick options.
- Full supported-currency list below the quick options.
- Search field matching code, name, and symbol. Case-insensitive.
- Empty result shows "No currencies match" text.
- Each option has an accessible label containing code and name, for example "Indian Rupee, INR".
- Uses the currency source named in task 001. Scale comes from that source (zero-decimal and three-decimal currencies correct).
- Virtualize the full list.

## Files to inspect

- `apps/mobile/src/data/money.ts` (current symbols for INR, USD, EUR)
- `apps/mobile/src/data/accounts.ts` (line 67, `ACCOUNT_CURRENCY_OPTIONS`; left in place until task 006)
- The currency source named in task 001

## Test first

Add failing component tests for the picker:

1. Quick options render as a radio group with INR selected by default when no value is given.
2. Search "yen" and "jpy" both find Japanese Yen. Search "$" finds USD.
3. Empty search shows the "No currencies match" text.
4. JPY formats with zero decimals and KWD with three (through the scale source).

Run and confirm failure:

```powershell
pnpm --filter @expense/mobile test
```

## Steps

1. Write the failing tests.
2. Build the picker component under `apps/mobile/src/components/`.
3. Make the tests pass.
4. Run `pnpm --filter @expense/mobile typecheck` and `pnpm --filter @expense/mobile lint`.

## Completion criteria

- [ ] Tests written first and then pass.
- [ ] Picker has no currency-specific hardcoding outside the named source.
- [ ] Accessibility labels and touch targets of at least 44pt are in place.

## Verification

- `pnpm --filter @expense/mobile test` passes.
- `pnpm --filter @expense/mobile lint` passes.
