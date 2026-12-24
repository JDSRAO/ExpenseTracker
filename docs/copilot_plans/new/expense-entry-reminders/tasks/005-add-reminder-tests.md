# 005 - Add reminder tests

**Status:** pending

[Back to plan](../plan.md)

## Dependencies

- [002 - Implement notification scheduling](002-implement-notification-scheduling.md)
- [003 - Add Settings reminder UX](003-add-settings-reminder-ux.md)
- [004 - Add notification navigation](004-add-notification-navigation.md)

## Goal

Add deterministic tests for reminder preference, scheduling, Settings, and navigation behavior.

## Scope

Cover:

- Off by default.
- 8:30 PM setup default.
- Permission grant and denial.
- Permission revocation.
- Scheduling success and failure.
- Unsupported platform.
- Enable, time change, disable, and exact single schedule.
- Duplicate setup prevention.
- Restart/reconciliation.
- Restore leaves reminder off.
- Notification tap opens expense Fast Entry.
- Repeated tap does not save or create data.

## Verification and docs

Exact commands:

- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm lint`

Native Android/iOS manual verification remains required for OS scheduling and permission behavior.

## Completion criteria

- Focused tests cover every acceptance criterion that can be automated.
- Tests would fail for duplicate schedules or notification-tap transaction creation.
- Manual native verification gaps are explicit.
