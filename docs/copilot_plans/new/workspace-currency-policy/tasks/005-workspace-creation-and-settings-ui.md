# 005 - Workspace creation and settings currency UI

**Status:** pending

Plan: [workspace-currency-policy](../plan.md)

## Prerequisites

- [003 - Expose currency change in the mobile repository](003-expose-currency-change-in-mobile-repository.md)
- [004 - Build the shared currency picker](004-shared-currency-picker.md)

## Goal

Users pick the currency when creating a workspace, and can change it in settings when the workspace has no financial records.

## Scope

- `apps/mobile/src/components/WorkspaceHeader.tsx`: create-workspace form gets the currency picker (default INR) next to the name field.
- `apps/mobile/src/screens/WorkspaceSettingsScreen.tsx`: currency row.
  - Unlocked: "Change" opens the picker, then a confirmation stating the number of accounts that will be retagged.
  - Locked: row disabled. Reason text: "Currency is locked because this workspace has N financial records." Link: "View blocking items".
  - Loading, error (nothing changed, retry), and success states.

## Files to inspect

- `apps/mobile/src/components/WorkspaceHeader.tsx`
- `apps/mobile/src/screens/WorkspaceSettingsScreen.tsx`
- Existing settings tests under `apps/mobile/src/screens/`

## Test first

Add failing tests:

1. Create form submits the selected currency. Default is INR.
2. Settings shows an enabled "Change" action when unlocked.
3. Settings shows a disabled row with the reason text when locked. The reason is text, not color alone.
4. A failed change shows an error and leaves the displayed currency unchanged.

Run and confirm failure:

```powershell
pnpm --filter @expense/mobile test
```

## Steps

1. Write the failing tests.
2. Add the picker to the create form.
3. Add the settings row with the three states.
4. Make the tests pass, then run `pnpm --filter @expense/mobile typecheck` and `pnpm --filter @expense/mobile lint`.

## Completion criteria

- [ ] Tests written first and then pass.
- [ ] No control appears that does not work: every disabled control shows its reason.
- [ ] Screens call the mobile repository and render results; no money logic in the UI.

## Verification

- `pnpm --filter @expense/mobile test` passes.
- `pnpm --filter @expense/mobile lint` passes.
