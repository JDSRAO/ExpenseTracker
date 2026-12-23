# 003 - Add the reusable floating add-transaction action

**Status:** pending

## Plan and prerequisites

- [Back to plan](../plan.md)
- Prerequisites: None

This task can be implemented alongside 002 after the shared UI conventions are known.

## Goal

Add a consistent accessible floating action button that opens the existing Fast Entry route.

## Scope

- Add a reusable FAB component or a clearly named shared mobile wrapper.
- Display a visible + symbol and accessible label “Add transaction.”
- Route to the existing `FastEntry` stack screen.
- Place the button above the bottom tab bar and scroll content.
- Preserve safe-area, iPhone, Android, and dynamic-text behavior.
- Reduce or suppress visible movement when reduced motion is enabled.

## UX requirements

- Minimum 56 px touch target.
- Never cover a bottom-tab label or primary row action.
- Provide bottom padding in scroll containers that host the FAB.
- Do not present the FAB as a completed entry control; Fast Entry retains review and save confirmation.

## Tests

Add focused mobile tests:

```bash
pnpm --filter @expense/mobile test
```

Required cases:

- FAB has the Add transaction accessibility label.
- Pressing the FAB navigates to `FastEntry`.
- FAB placement does not add a duplicate add button inside the Overview action area.

## Completion criteria

- FAB behavior is accessible and consistent.
- Existing Fast Entry route and posting flow remain unchanged.
- Device-style layout checks show no covered navigation or primary content.

## Verification

```bash
pnpm --filter @expense/mobile test
pnpm typecheck
pnpm lint
```
