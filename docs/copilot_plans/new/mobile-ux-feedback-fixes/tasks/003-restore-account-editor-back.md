# 003 - Restore Account Editor Back Arrow

**Status:** pending

Back to [plan](../plan.md). Prerequisites: none.

## Goal

Show the native back arrow on Add Account and Edit Account, while keeping the in-form Cancel button
and the unsaved-changes guard.

## Scope

- [AccountEditorScreen.tsx](../../../../../apps/mobile/src/screens/AccountEditorScreen.tsx) lines
  192–193 (`headerBackVisible: false` and custom `headerLeft`).

## Implementation

- Remove `headerBackVisible: false` and the custom `headerLeft`.
- Confirm `usePreventRemove` or the equivalent guard runs on native back with unsaved changes.

## Tests

- `pnpm --filter @expense/mobile test`: back guard shown when dirty; no guard when clean.
- Native back with unsaved changes triggers the discard prompt (the `usePreventRemove` guard still
  fires once the custom `headerLeft` is removed). Verify this by test, not only by reading code.
- The in-form Cancel button still exits the screen without changing its behavior.

## Completion criteria

- [ ] Native back arrow visible; Cancel kept.
- [ ] `pnpm --filter @expense/mobile test` passes.
