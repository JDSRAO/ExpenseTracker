# 005 - Add reminder tests

**Status:** done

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

## Test report

Automated coverage was added for preference defaults and 8:30 PM setup, permission grant and denial,
revocation, scheduling success/failure, unsupported builds, enable/time-change/disable behavior,
stable exact-one scheduling, duplicate reconciliation prevention, restart reconciliation, restore,
and notification-tap Fast Entry behavior. The navigation tests verify response deduplication and reject
navigation payloads that would create or preload transaction data; the Fast Entry test verifies an
empty reminder entry makes no `addTransaction` call on mount.

Remaining non-Android and emulator-only manual gaps:

- iOS device verification is out of scope.
- A timezone-change manual test could not be completed because this production emulator build
  blocks property and Settings UI timezone changes; wall-clock persistence is covered by deterministic
  contract and reconciliation tests.

Emulator web verification passed: Expo web loaded on the Android emulator, Dashboard and Settings
opened, and unsupported web behavior omitted reminder controls. Native notification and scheduling
behavior still require a successful Android/iOS build and physical or configured-device verification.

Native emulator verification passed for the APK build and core Settings states:

- Docker `pnpm build:apk` produced a signed release APK successfully.
- The APK installed and launched on Android emulator API 37.
- Initial denied notification permission opened the “Open system settings” recovery action.
- Granting emulator notification permission restored the off state.
- Enabling the reminder showed “Enabled” and “Daily expense reminder is enabled for 8:30 PM.”
- Disabling the reminder showed “Off” and “Daily expense reminder is off.”
- Native Android settings navigation and time-picker controls were reachable.

At 20:10 IST on 2026-12-24, changing the reminder to 8:10 PM produced one live Android notification:

- Notification title: “Add today’s expenses”
- Notification body: “Record purchases and payments while they are fresh.”
- Stable notification identifier: `expense-entry-daily-reminder-v1`
- Android alarm was scheduled for `2026-12-25 20:10:00`, confirming wall-clock replacement and no
  remaining 8:30 PM alarm.
- Tapping the notification opened empty expense Fast Entry with `Expense` preselected, amount
  `0.00`, and no entered description or saved draft.
- Rebooting the Android emulator and reopening the app preserved the 8:10 PM enabled state.
- Post-reboot Android alarm reconciliation retained one expense notification event at 20:10.

The following native checks remain explicit manual gaps: exact wall-clock delivery and one-visible-schedule
verification, reboot/restart reconciliation, timezone wall-clock preservation, and notification-tap
navigation to empty expense Fast Entry.
