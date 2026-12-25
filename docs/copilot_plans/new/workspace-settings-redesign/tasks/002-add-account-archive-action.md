# 002 - Add account archive action

**Status:** pending

Plan: [Workspace settings redesign](../plan.md)

## Prerequisites

- [001 - Add account opening balance section](001-add-account-opening-balance-section.md): both tasks edit `AccountEditorScreen.tsx`, so this task starts after 001 is done.

## Goal

Add an archive action to the account editor in edit mode.

## Scope

- [AccountEditorScreen.tsx](../../../../../apps/mobile/src/screens/AccountEditorScreen.tsx) only.
- Call `repository.archiveAccount`, the same method the current Workspace screen uses.

## Behavior

- Show "Archive account" in edit mode. It is disabled with the reason "Save or discard your changes first." when the draft is dirty.
- Confirmation dialog text includes: "Archive hides this account from new entries and lists. Existing transactions and reports are kept."
- Use destructive styling for the confirm button.
- Errors show an alert with the repository message.
- Do not add a posting-based block. Archive behaves as it does today ([repository.ts](../../../../../packages/database/src/repository.ts), around line 960).

## Verification

- Add tests in [AccountEditorScreen.test.tsx](../../../../../apps/mobile/src/screens/AccountEditorScreen.test.tsx) for: disabled while dirty, confirmation shown, confirm calls `archiveAccount`, cancel does nothing.
- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`

## Completion criteria

- AC-2 is met for accounts.
- Tests and checks pass.
