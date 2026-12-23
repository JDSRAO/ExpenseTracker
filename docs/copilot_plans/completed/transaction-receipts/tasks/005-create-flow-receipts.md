# 005 - Add receipts during transaction creation

**Status:** done

Plan: [Transaction receipt attachments](../plan.md)

## Goal and scope

Allow users to select camera, photo-library, or PDF/document receipts in the Fast Entry transaction form. Selections remain local to the unsaved draft; saving the transaction first preserves ledger correctness and then persists every receipt against the created transaction.

## Prerequisites and verified files

Depends on [003 - Add transaction UI and media-aware backup/restore](003-attachment-ui-and-backup-restore.md). Inspect `apps/mobile/src/screens/FastEntryScreen.tsx`, `apps/mobile/src/navigation/types.ts`, `apps/mobile/src/screens/TransactionDetailScreen.tsx`, and their tests.

## Outcomes and invariants

- Camera, photo-library, and document/PDF selection use the existing Expo-compatible adapters.
- Type and 25 MiB limits are validated before a selection enters the draft.
- Pending receipts are removable and discarded with the unsaved transaction.
- The transaction save succeeds independently of receipt persistence; attachment failures are explicit and do not claim the transaction failed.
- The transaction and journal payloads are unchanged; receipts add attachment metadata and operation-log records only.

## Tests and documentation

Add Fast Entry mobile tests for staged selection, removal, saved-transaction attachment handoff, and attachment-failure handoff. Run `pnpm --filter @expense/mobile test`, `pnpm typecheck`, `pnpm lint`, and `pnpm test:accounting`.

## Completion criteria

Users can add receipts while creating a transaction, and a failed receipt copy does not reverse or misreport the saved transaction.

## Verification

- `pnpm --filter @expense/mobile test -- FastEntryScreen.test.tsx`: 7 tests passed.
- Full mobile suite: passed across 18 test-file suites during amendment verification.
- `pnpm test:accounting`: 59 tests passed.
- `pnpm typecheck`: passed.
- `pnpm lint`: passed.
- `pnpm build`: passed for Web, iOS, and Android.
