**Status:** pending

# 006 - Apply Foundation to Workspace and Form Loading

[Back to plan](../plan.md)

## Prerequisites

- [002 - Add shared state primitives](002-add-shared-state-primitives.md)

## Goal

Make workspace switching and option-dependent forms preserve context and communicate loading,
failure, and retry safely.

## Files and packages to inspect

- [WorkspaceSwitcherSheet.tsx](../../../../../apps/mobile/src/components/WorkspaceSwitcherSheet.tsx)
- [WorkspaceSwitcherSheet.test.tsx](../../../../../apps/mobile/src/components/WorkspaceSwitcherSheet.test.tsx)
- [WorkspaceHeader.tsx](../../../../../apps/mobile/src/components/WorkspaceHeader.tsx)
- [CreateWorkspaceForm.tsx](../../../../../apps/mobile/src/components/CreateWorkspaceForm.tsx)
- Representative editor screens

## Outcomes

- Preserve unsaved workspace or editor values during option loading and retry.
- Keep the active workspace identifiable during switching.
- Clarify unavailable workspace or entry options.
- Preserve dirty-draft guards and existing close/discard behavior.
- Avoid displaying stale options as current after a workspace change.

## Test-first

Update workspace switcher and representative form tests for loading, retry, dirty draft, failure,
and successful completion.

Before implementation, run:

- `pnpm --filter @expense/mobile test -- src/components/WorkspaceSwitcherSheet.test.tsx src/components/CreateWorkspaceForm.test.tsx`

## Verification

- `pnpm --filter @expense/mobile test -- src/components/WorkspaceSwitcherSheet.test.tsx src/components/CreateWorkspaceForm.test.tsx`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`

## Completion criteria

- Workspace and form context are stable during loading and recovery.
- Unsaved values remain intact unless the user explicitly discards them.
- No stale workspace-dependent options remain available after switching.
