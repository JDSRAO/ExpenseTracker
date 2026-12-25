# 005 - Replace switcher settings button with gear

**Status:** pending

Plan: [Workspace settings redesign](../plan.md)

## Prerequisites

None. This task has no prerequisites and can run in parallel with the screen work.

## Goal

Replace the text "Settings" button in the workspace switcher modal with a gear icon.

## Scope

- [WorkspaceHeader.tsx](../../../../../apps/mobile/src/components/WorkspaceHeader.tsx) only.
- Use a MaterialCommunityIcons gear from `@expo/vector-icons`.

## Behavior

- The gear opens App settings. Its `accessibilityLabel` is "Open App settings". The current label is "Open Settings".
- The "Workspace settings" button in the modal stays unchanged.

## Verification

- Update [WorkspaceHeader.test.tsx](../../../../../apps/mobile/src/components/WorkspaceHeader.test.tsx) to query the gear by its new label and confirm it navigates to App settings.
- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`

## Completion criteria

- AC-5 is met.
- Tests and checks pass.
