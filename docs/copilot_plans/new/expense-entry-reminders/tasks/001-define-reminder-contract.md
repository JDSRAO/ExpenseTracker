# 001 - Define reminder contract

**Status:** pending

[Back to plan](../plan.md)

## Goal

Define a device-local reminder preference and platform state model without touching accounting or
database journal state.

## Prerequisites

No prerequisites.

## Scope

Inspect [SettingsScreen.tsx](../../../../../apps/mobile/src/screens/SettingsScreen.tsx), existing
AsyncStorage usage, and notification status patterns. Define:

- `enabled` preference.
- Local hour and minute.
- Stable notification identifier.
- Last scheduling status.
- Effective states: off, setting up, enabled, permission required, permission denied,
  scheduling failed, unsupported.

Define deterministic reconciliation rules for startup, permission revocation, restore, and
unsupported platforms.

## Outcomes and invariants

- Preference storage remains device-local.
- Reminder preference is excluded from backup and restore.
- The effective enabled state requires successful permission and scheduling.
- No accounting or ledger entities are created.
- Changing the time preserves a local wall-clock hour/minute.

## Verification and docs

Add focused pure-contract tests if a non-platform module is introduced.

Exact command:

- `pnpm --filter @expense/mobile test`

Update no roadmap status in this task.

## Completion criteria

- Contract types and reconciliation rules are documented.
- State transitions cover enable, disable, denial, revoked permission, failure, unsupported,
  restart, and timezone changes.
- The contract does not require database schema or backup changes.
