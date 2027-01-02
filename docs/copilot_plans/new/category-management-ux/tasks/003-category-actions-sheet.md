# 003 - Category actions sheet

**Status:** pending

Plan: [category-management-ux](../plan.md)

## Prerequisites

None. Safe to run in parallel with Task 001.

## Goal

Provide an accessible ellipsis action sheet for category Archive and Restore,
including blocked states and recoverable failures.

## Scope

- Add `apps/mobile/src/components/CategoryActionsSheet.tsx`.
- Follow the focus, backdrop, dismissal, and accessibility patterns in
  `apps/mobile/src/components/AccountActionsSheet.tsx`.
- Show category name heading and only the valid secondary action:
  - Archive for non-archived categories;
  - Restore for archived categories.
- Accept the archive block reason computed from the full category list; show
  the explanation and disable Archive when blocked.
- Preserve existing confirmation dialogs, naming the category.
- Keep the sheet open through the confirmed write:
  - show busy state on the action;
  - on failure, show an inline alert with the error plus `Retry`;
  - Retry repeats the already-confirmed operation without reopening the
    confirmation dialog;
  - on success, close the sheet; parent shows the success toast.
- Backdrop, Android back, or Cancel closes without writing.
- Icon + text labels are allowed inside the sheet; Archive is destructive
  styling. No icon-only actions.

## Test first

1. Add `apps/mobile/src/components/CategoryActionsSheet.test.tsx` covering:
   - Archive visible only for non-archived categories; Restore visible only for
     archived categories;
   - blocked Archive is disabled and the reason is shown;
   - Archive and Restore confirm before invoking callbacks;
   - busy state prevents duplicate action;
   - failed Archive/Restore shows inline error and Retry; Retry invokes the
     confirmed operation without another confirmation;
   - success calls close/success callback once;
   - backdrop/back/Cancel closes without calling write callbacks;
   - accessible heading, action labels, and modal focus behavior.
2. Run `pnpm --filter @expense/mobile test -- src/components/CategoryActionsSheet.test.tsx`.
   Expect failure because the component does not exist.

## Implementation

- Keep repository writes out of the sheet; pass async `onArchive`/`onRestore`
  callbacks from the parent, which owns refresh and toast behavior.
- Use existing `Alert`, `Modal`, `ActivityIndicator`/busy button props, and
  `AppText` alert roles.
- Focus the heading when opened, matching existing sheet behavior.

## Verification

- `pnpm --filter @expense/mobile test -- src/components/CategoryActionsSheet.test.tsx`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`

## Docs

- No schema, ledger, or accounting docs change.

## Done when

- Sheet behavior and recovery are covered by tests.
- Blocked Archive is disabled and explained inside the sheet.
- No write occurs on dismissal; Retry is safe and does not re-confirm.
