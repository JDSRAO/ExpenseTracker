# 004 - Formats settings UI

**Status:** done

Plan: [workspace-display-formats](../plan.md)

## Prerequisites

- [002 - Replace locale with display formats in the data layer](002-replace-locale-with-display-formats.md)
- [003 - Build the presets and the shared formatter](003-presets-and-shared-formatter.md)

## Goal

Users change the workspace display formats from settings, with a live preview.

## Scope

- Formats section in `apps/mobile/src/screens/WorkspaceSettingsScreen.tsx`:
  - date format radio group
  - number preset radio group
  - first day of week radio group
  - preview line with a sample date and amount
- Save through the mobile repository. The operation is logged like other workspace updates.
- Weekly budget note (when first day is Sunday): state that weekly budgets run Monday to Sunday and show the actual range. Applies because task 001 chose option (a).

## Files to inspect

- `apps/mobile/src/screens/WorkspaceSettingsScreen.tsx`
- Budget screen and its weekly range display (`apps/mobile/src/screens/BudgetEditorScreen.tsx`, around lines 114–131)

## Test first

Add failing tests:

1. Formats section shows the three groups with the current values selected.
2. The preview updates when a preset changes.
3. A failed save shows an error and keeps the previous format.
4. The weekly budget note appears when first day is Sunday.

Run and confirm failure:

```powershell
pnpm --filter @expense/mobile test
```

## Steps

1. Write the failing tests.
2. Build the section with text labels and the preview.
3. Wire save through the repository.
4. Re-run tests, then `pnpm --filter @expense/mobile typecheck` and `pnpm --filter @expense/mobile lint`.

## Completion criteria

- [x] Tests written first and then pass.
- [x] Controls have text labels and accessible names.
- [x] Preview is announced to screen readers.

## Results

- Agent: React Native UI Implementer (worker `b3ef3ef6-c0da-4ecd-bf81-88b30bc8487d`), with one same-task follow-up for the preview scale and the week-range logic.
- Supervision: one follow-up. The worker fixed the preview to use the workspace currency scale (`currencyScale` from `@expense/validation`) and made the Sunday note use the ledger's `resolveBudgetPeriod`. The ledger change is type-only: its parameter widened to `Pick<Budget, ...>`.
- Formats section in `WorkspaceSettingsScreen.tsx`: three radio groups, a polite live-region preview, and a Sunday weekly-budget note with the Monday to Sunday range. Save goes through the new `updateWorkspaceDisplayFormats` (mobile repository, then database repository via `updateWorkspace`, so it is operation-logged; no write if unchanged). A failed save restores the previous format and shows an error.
- Docs: `apps/mobile/README.md` lists Formats in the Workspace settings grouping.
- Validation (orchestrator rerun): `pnpm --filter @expense/ledger test` 26/26 and typecheck exit 0; `pnpm --filter @expense/mobile test` 369/369 passed; `pnpm --filter @expense/mobile typecheck` exit 0; `pnpm --filter @expense/mobile lint` exit 0; `pnpm --filter @expense/database test` 73/73 passed (before the follow-up).
- Open items: the Sunday note uses the UTC date, which can differ from the local date near midnight. Old operation-log entries and backups still carry `locale` (task 002 item).

## Verification

- `pnpm --filter @expense/mobile test` passes.
- `pnpm --filter @expense/mobile lint` passes.
