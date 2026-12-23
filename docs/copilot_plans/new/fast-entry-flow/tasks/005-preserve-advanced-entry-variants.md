**Status:** pending

# 005 - Preserve Advanced Entry Variants

[Back to plan](../plan.md)

## Dependencies

- [001 - Define staged entry state](001-define-staged-entry-state.md)
- [003 - Organize details stage](003-organize-details-stage.md)

## Goal

Ensure staged entry preserves splits, transfers, card variants, repeat drafts, and cross-currency
constraints.

## Files and packages to inspect

- [FastEntryScreen.tsx](../../../../../apps/mobile/src/screens/FastEntryScreen.tsx)
- [entryFormValidation.ts](../../../../../apps/mobile/src/screens/entryFormValidation.ts)
- [entryForm.ts](../../../../../apps/mobile/src/screens/entryForm.ts)
- [sqliteRepository.ts](../../../../../apps/mobile/src/data/sqliteRepository.ts)
- [accounting-rules.md](../../../../../docs/accounting-rules.md)

## Outcomes

- Keep split allocations exact and visible to the user before review.
- Keep transfer source, destination, exchange-rate/destination, fee, and fee-category fields visible
  only for transfer.
- Keep card purchase category/card fields and card repayment funding/outstanding constraints.
- Preserve repeat-draft unavailable-selection replacements.
- Preserve cross-currency transfer requirements without introducing inferred rates or accounts.
- Preserve receipt staging and selected receipt removal.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/database test`
- `pnpm test:accounting`

## Completion criteria

- All existing variant tests pass or are updated only for intentional stage navigation.
- Review cannot bypass transfer/cross-currency/card/split validation.
- No UI infers currency, exchange rate, or destination.
