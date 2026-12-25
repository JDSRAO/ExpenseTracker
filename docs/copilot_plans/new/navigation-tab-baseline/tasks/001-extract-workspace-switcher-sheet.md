# 001 - Extract workspace switcher sheet

**Status:** pending

Back to [plan](../plan.md).

## Prerequisites

None.

## Goal

Move the switcher `Modal` and its state-driven content out of [WorkspaceHeader.tsx](../../../../../apps/mobile/src/components/WorkspaceHeader.tsx) into a reusable `WorkspaceSwitcherSheet` component, so the Workspace tab can open it without duplicating logic.

## Scope

- Create `apps/mobile/src/components/WorkspaceSwitcherSheet.tsx` with props `visible: boolean` and `onClose: () => void`. It owns the create-workspace form state and calls `useFinance()` for workspaces.
- `WorkspaceHeader` keeps the pill and passes `visible`/`onClose` to the sheet.
- No visual or behavior change.

## Invariants

- Focus management (panel heading focus on open, pill focus on close) continues to work. If the focus target lives in the header, keep the return-focus behavior in the header.
- Settings and Workspace settings navigation still use `navigation.navigate`.

## Verification

- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile test -- WorkspaceHeader`

## Completion criteria

- Sheet renders from `WorkspaceHeader` with no changed assertions in `WorkspaceHeader.test.tsx`.
- Typecheck and the targeted test pass.
- Task status changed to `done` in this file and in the plan.
