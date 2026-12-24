# 002 - Implement notification scheduling

**Status:** pending

[Back to plan](../plan.md)

## Dependencies

- [001 - Define reminder contract](001-define-reminder-contract.md)

## Goal

Implement local permission, scheduling, cancellation, replacement, and schedule reconciliation.

## Scope

Add `expo-notifications` native configuration and a mobile notification adapter. Use one stable
notification identifier and serialize enable, time-change, disable, and reconciliation operations.

Implement:

- Permission check and request.
- Daily repeating local schedule for one wall-clock time.
- Schedule cancellation.
- Schedule replacement.
- Permission revocation detection.
- Unsupported-platform detection.
- Startup/status reconciliation.
- Notification response metadata.

Do not add push, server, or remote scheduling.

## Outcomes and invariants

- Exactly one expense reminder notification exists while enabled.
- Failed scheduling leaves the effective state off.
- Disabling cancels the existing schedule.
- Changing time cancels and replaces the existing schedule.
- Restore does not create or enable a reminder.

## Verification and docs

Exact commands:

- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm typecheck`
- `pnpm lint`

Perform native Android/iOS verification for permission grant, denial, revocation, reboot, restart,
timezone, and notification delivery.

## Completion criteria

- Permission and scheduling calls are deterministic and testable.
- Native dependency and app configuration are complete.
- Duplicate schedule and stale-schedule scenarios pass focused tests.
