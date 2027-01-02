# P0-003: Shared UI labels

**Status:** pending

**Plan:** [Full plain-language pass](../plan.md)

## Goal and scope

Replace generic technical phrases in shared components with plain copy that follows the Finora brand tone.

## File references and current copy

| Screen/Component | Line(s) | Current copy | Plain copy |
|---|---|---|---|
| WorkspaceHeader.tsx | ~15 | "Loading..." | "Updating your balances…" |
| WorkspaceHeader.tsx | ~18 | "Error: " | "We couldn't refresh the report. Try again." |
| WorkspaceHeader.tsx | ~20 | "Failed" | "Something went wrong. Check your connection." |
| WorkspaceSwitcherSheet.tsx | ~8 | "Error loading workspaces" | "Couldn't load workspaces. Try again." |
| CurrencyPicker.tsx | ~22 | "Failed to load currencies" | "Couldn't load currency list. Try again." |

## Outcomes and invariants

- No network or service behavior is changed.
- Error recovery actions remain the same; only the copy describing the error changes.
- Loading states still indicate async activity in progress.

## Verification and docs

- Run `pnpm --filter @expense/mobile test -- --grep "WorkspaceHeader"` — all tests pass.
- Run `pnpm --filter @expense/mobile test -- --grep "WorkspaceSwitcher"` — all tests pass.
- Run `pnpm typecheck` and `pnpm lint` — no new errors.
- Visually confirm on the running app that loading/error copy matches the Finora brand contract patterns.

## Completion criteria

- All shared UI label replacements are in place.
- No test failures introduced by the copy changes.
- Plan task marked `done`.