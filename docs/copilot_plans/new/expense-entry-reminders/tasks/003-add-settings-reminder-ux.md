# 003 - Add Settings reminder UX

**Status:** pending

[Back to plan](../plan.md)

## Dependencies

- [001 - Define reminder contract](001-define-reminder-contract.md)

## Goal

Add an accessible daily expense reminder control to Settings.

## Scope

Add a Preferences section using existing `LedgerGroup`, `Row`, `Button`, and `AppText` patterns:

- Daily expense reminder toggle.
- Time row using the existing React Native community DateTimePicker pattern.
- 8:30 PM initial setup suggestion.
- Text status for enabled, off, setup, denied, failed, and unsupported states.
- Open-system-settings action for denied permission.
- Retry action for scheduling failure.
- Progress state that prevents duplicate setup operations.

## Outcomes and invariants

- Toggle off is the default effective state.
- On appears only after permission and scheduling succeed.
- Status copy does not rely on color.
- Unsupported platforms omit or clearly disable the control.
- Dynamic text and screen-reader labels remain readable.
- No control creates, infers, or posts financial data.

## Verification and docs

Exact commands:

- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/mobile typecheck`

Add Settings tests for default, enable, denial, failure, time change, disable, and unsupported
states.

## Completion criteria

- Settings exposes all required effective states.
- The control and time remain usable with dynamic text.
- Failed setup provides an actionable next step.
