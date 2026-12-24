**Status:** pending

# 002 - Categorize Settings and Add About

[Back to plan](../plan.md)

## Dependencies

- [001 - Establish safe-area shell](001-establish-safe-area-shell.md)

## Goal

Turn Settings into a scanable sectioned index and add a dedicated About route with version/build
and licensing information.

## Prerequisites

Task 001 must establish the shared app-shell layout behavior.

## Files and packages to inspect

- [SettingsScreen.tsx](../../../../../apps/mobile/src/screens/SettingsScreen.tsx)
- [SettingsScreen.test.tsx](../../../../../apps/mobile/src/screens/SettingsScreen.test.tsx)
- [navigation/types.ts](../../../../../apps/mobile/src/navigation/types.ts)
- [App.tsx](../../../../../apps/mobile/src/App.tsx)
- [app.json](../../../../../apps/mobile/app.json)
- [export-formats.md](../../../../../docs/export-formats.md) for existing third-party license context

## Outcomes

- Reorganize Settings into Preferences, Data and financial setup, Import and backup, and About.
- Keep Categories, Payment Modes, recurring transactions, CSV, backup, restore, and appearance
  destinations working.
- Add `About` to `RootStackParamList`, App navigation, and Settings.
- Show app marketing version and build number when available.
- Show a visible fallback for unavailable build metadata.
- Show local-data and licensing information.
- Provide a license inventory or bundled license text that can be reviewed offline.
- Do not invent support, privacy, or website links.

## Licensing approach

Use an existing dependency inventory/generation pattern if one exists. Otherwise add a maintained
mobile resource generated from direct runtime dependencies and include required license text. The
About screen must not claim externally hosted or fetched licensing data.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- Settings routes remain reachable and existing backup/CSV tests continue passing.
- About version/build values come from configuration and have no duplicated display constant.
- Licensing content is accessible and scrollable offline.
- No fake support or privacy controls are added.
