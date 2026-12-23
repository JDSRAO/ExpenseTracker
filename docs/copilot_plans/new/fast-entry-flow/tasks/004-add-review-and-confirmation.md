**Status:** pending

# 004 - Add Review and Confirmation

[Back to plan](../plan.md)

## Dependencies

- [001 - Define staged entry state](001-define-staged-entry-state.md)
- [002 - Add capture stage](002-add-capture-stage.md)
- [003 - Organize details stage](003-organize-details-stage.md)

## Goal

Present a concise review that clearly identifies what will be posted and support safe edit/cancel.

## Files and packages to inspect

- [FastEntryScreen.tsx](../../../../../apps/mobile/src/screens/FastEntryScreen.tsx)
- [entryFormValidation.ts](../../../../../apps/mobile/src/screens/entryFormValidation.ts)
- [TransactionDetailScreen.tsx](../../../../../apps/mobile/src/screens/TransactionDetailScreen.tsx)

## Outcomes

- Show amount, type, merchant, category/account, date, and selected optional context.
- Explain that posting creates the transaction and balanced ledger entries together.
- Save only from review and prevent duplicate submission while busy.
- Return to details for edits without losing draft values.
- Preserve attachment failure and general repository error recovery.
- Keep existing discard confirmation behavior on cancel.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm test:accounting`

## Completion criteria

- Review contains no hidden required field or surprise accounting transformation.
- Save is disabled while busy or while required choices are unavailable.
- Retry after failure does not duplicate post/attachment operations.
