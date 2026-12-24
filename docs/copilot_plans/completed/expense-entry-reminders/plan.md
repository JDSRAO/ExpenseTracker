# Expense entry reminders

**Status:** completed

## Goal and user value

Help users remember to record expenses at a consistent time by providing one opt-in daily
local notification. The reminder should open the existing expense entry workflow without
preloading or saving financial data.

## Scope and exclusions

### MVP scope

- One device-local daily expense reminder.
- Off by default.
- User-selected local wall-clock time, initially suggested at 8:30 PM.
- Settings toggle, time picker, and text status.
- Notification permission and scheduling status.
- Permission-denied, scheduling-failed, unsupported, and retry recovery states.
- Stable notification identifier and exactly one schedule.
- Notification tap opens empty expense Fast Entry with expense mode preselected.
- App-restart and permission-revocation reconciliation.
- Android, iOS, and web behavior.
- Focused tests, accessibility coverage, and user documentation.

### Phase 2 exclusions

The following capabilities are explicitly excluded from MVP and deferred to Phase 2:

- Multiple reminders.
- Weekday or selected-date configuration.
- Snooze.
- Smart, activity-based, or contextual reminders.
- Push notifications or server-side scheduling.
- Cloud synchronization of reminder preferences.
- Multiple schedules or reminders.
- Reminder-created or reminder-prefilled transactions.
- Preselected categories or accounts.
- Notification history or analytics.
- Reminder scheduling on unsupported web builds.

## Assumptions and decisions

- Reminder preferences are device-local and are not included in SQLite backup/restore.
- The effective enabled state becomes on only after permission and scheduling both succeed.
- A 20:30 local wall-clock time is the initial setup suggestion.
- Changing the timezone does not silently change the selected wall-clock time.
- Notification tap navigation does not create or infer any ledger transaction.
- `@react-native-async-storage/async-storage` is used only for device preference state.
- No database migration or accounting behavior is required.

## Current behavior and source of truth

- Settings preferences are rendered in [SettingsScreen.tsx](../../../../apps/mobile/src/screens/SettingsScreen.tsx).
- Expense entry is owned by [FastEntryScreen.tsx](../../../../apps/mobile/src/screens/FastEntryScreen.tsx).
- The existing Fast Entry route is declared in [navigation/types.ts](../../../../apps/mobile/src/navigation/types.ts).
- Notification permission status has a read-only card-reminder abstraction in
  [statementReminderStatus.ts](../../../../apps/mobile/src/screens/statementReminderStatus.ts).
- AsyncStorage is already a mobile dependency and is used for device-local selections.
- Notification scheduling dependencies are not configured in [package.json](../../../../apps/mobile/package.json)
  or [app.json](../../../../apps/mobile/app.json).
- Accounting invariants remain authoritative in [accounting-rules.md](../../../accounting-rules.md);
  this feature creates no journal, posting, or ledger state.

## Architecture and data flow

1. Settings loads one device preference: enabled, hour, minute, and last scheduling status.
2. The user enables the reminder; the mobile notification adapter requests permission.
3. Permission success creates or replaces one local notification under a stable identifier.
4. Permission denial or scheduling failure leaves the effective state off and exposes recovery copy.
5. App startup, notification-response handling, or Settings refresh reconciles permission and schedule.
6. Notification tap opens Fast Entry without a draft or prefilled accounting fields.
7. Disabling or changing time performs cancellation/replacement before persisting the final preference.

No reminder state is copied into the ledger, backup snapshot, workspace, or future sync queue.

## User flow and states

- **Off:** Toggle off, time remains stored for future setup, no next-reminder status.
- **Setup in progress:** Prevent duplicate enable/retry operations and show progress.
- **Enabled:** Toggle on and show the next local reminder time.
- **Permission required:** Toggle off, explain that notification permission is needed.
- **Permission denied:** Toggle off, provide an open-system-settings action and status refresh.
- **Scheduling failed:** Toggle off, explain the failure, and provide retry.
- **Unavailable:** Omit the control on web/unsupported builds or show a clear non-interactive explanation.
- **Permission revoked after setup:** Effective state off; cancel stale schedule and preserve preferred time.

Copy must be understandable by assistive technology and must not use color alone to represent status.

## Risks and safeguards

- Native notification setup is build-dependent; native device verification is mandatory.
- OS restrictions or battery policies can prevent delivery despite successful scheduling.
- Permission may be revoked while the app is closed.
- Duplicate schedules must be prevented by stable identity and serialized enable/change/disable actions.
- Timezone changes must preserve wall-clock preference and recompute only the next delivery.
- Web behavior must not expose a misleading on state.
- Restore must not enable or reschedule reminders silently.

## Tasks and dependencies

1. [001 - Define reminder contract](tasks/001-define-reminder-contract.md) — define preference and
   platform state contracts.
2. [002 - Implement notification scheduling](tasks/002-implement-notification-scheduling.md) —
   depends on [001 - Define reminder contract](tasks/001-define-reminder-contract.md).
3. [003 - Add Settings reminder UX](tasks/003-add-settings-reminder-ux.md) — depends on
   [001 - Define reminder contract](tasks/001-define-reminder-contract.md).
4. [004 - Add notification navigation](tasks/004-add-notification-navigation.md) — depends on
   [001 - Define reminder contract](tasks/001-define-reminder-contract.md) and
   [002 - Implement notification scheduling](tasks/002-implement-notification-scheduling.md).
5. [005 - Add reminder tests](tasks/005-add-reminder-tests.md) — depends on tasks
   [002](tasks/002-implement-notification-scheduling.md),
   [003](tasks/003-add-settings-reminder-ux.md), and
   [004](tasks/004-add-notification-navigation.md).
6. [006 - Update reminder documentation](tasks/006-update-reminder-documentation.md) — depends on
   [005 - Add reminder tests](tasks/005-add-reminder-tests.md).
7. [007 - Complete and archive plan](tasks/007-complete-and-archive-plan.md) — depends on every
   preceding task and is the completion gate.

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Reminder defaults off and persists one selected local time. | [001](tasks/001-define-reminder-contract.md), [003](tasks/003-add-settings-reminder-ux.md) | Contract and Settings tests; `pnpm --filter @expense/mobile test` |
| AC-02: Enable, change, disable, denial, revocation, and failure states are deterministic. | [002](tasks/002-implement-notification-scheduling.md), [003](tasks/003-add-settings-reminder-ux.md) | Scheduling and Settings tests; native manual verification |
| AC-03: Exactly one daily notification is scheduled under a stable identifier. | [002](tasks/002-implement-notification-scheduling.md) | Scheduling tests and Android/iOS device verification |
| AC-04: Notification tap opens empty expense Fast Entry. | [004](tasks/004-add-notification-navigation.md) | Navigation tests and Android/iOS response verification |
| AC-05: Restore and restart do not silently enable or duplicate reminders. | [001](tasks/001-define-reminder-contract.md), [002](tasks/002-implement-notification-scheduling.md), [005](tasks/005-add-reminder-tests.md) | Persistence, reconciliation, and mobile test verification |
| AC-06: MVP exclusions remain separate from roadmap implementation scope. | [006](tasks/006-update-reminder-documentation.md) | Roadmap and documentation review |

## Review checklist

- [ ] Scope, exclusions, assumptions, and open decisions are visible.
- [ ] Acceptance criteria map to task files and verification.
- [ ] Task dependencies agree and the graph is acyclic.
- [ ] Permission, scheduling, timezone, reboot, restore, and accessibility risks are covered.
- [ ] No ledger, migration, or accounting behavior is included.
