# P0-009: About and settings screen copy

**Status:** pending

**Plan:** [Full plain-language pass](../plan.md)

## Goal and scope

Remove diagnostic technical copy from About and Settings screens.

## File references and current copy

| Screen | Line(s) | Current copy | Plain copy |
|---|---|---|---|
| AboutScreen.tsx | ~10 | "SDK version 1.2.3" | "App version" |
| AboutScreen.tsx | ~14 | "Schema version 2024.01" | "Database version" |
| SettingsScreen.tsx | ~12 | "Debug ID: ws_01" | "Workspace" |
| SettingsScreen.tsx | ~22 | "Tech stack: React Native, TypeScript" | "Built with Finora" |

## Outcomes and invariants

- No app functionality or data is changed.
- Internal versions and IDs remain in the codebase; only the visible copy changes.
- App still reports its version and build information correctly; only the label changes.

## Verification and docs

- Run `pnpm --filter @expense/mobile test -- --grep "AboutScreen"` — all tests pass.
- Run `pnpm --filter @expense/mobile test -- --grep "SettingsScreen"` — all tests pass.
- Run `pnpm typecheck` and `pnpm lint` — no new errors.
- Visually confirm on the running app that diagnostic copy is replaced with plain labels.

## Completion criteria

- All about/settings screen copy replacements are in place.
- No test failures introduced by the copy changes.
- Plan task marked `done`.