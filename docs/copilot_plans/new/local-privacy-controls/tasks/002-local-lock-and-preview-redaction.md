# 002 - Implement local lock and preview redaction

**Status:** pending

Plan: [On-device privacy controls](../plan.md)

## Goal and scope

Implement opt-in device authentication and app-switcher redaction in the mobile application shell and Settings.

## Prerequisites and verified files

Depends on [001 - Verify platform APIs and lock contract](001-platform-auth-and-lock-contract.md). Inspect `apps/mobile/src/App.tsx`, `apps/mobile/src/state/FinanceProvider.tsx`, `apps/mobile/src/screens/SettingsScreen.tsx`, and navigation types.

## Outcomes and invariants

- Cover sensitive UI immediately on background and reauthenticate after the approved timeout.
- Preserve the prior route and unsaved drafts; never render protected financial screens while locked.
- Expose an accessible retry/cancel path and explain unavailable device-auth support.
- Keep Settings preference local and make no changes to database encryption or backup format.

## Tests and documentation

Add mobile tests for first launch, background/foreground timing, success, failure, cancellation, unavailable auth, route restoration, and draft retention. Run `pnpm --filter @expense/mobile test`, `pnpm typecheck`, `pnpm lint`, and `pnpm build`.

## Completion criteria

Lock and redaction work offline, mobile tests cover failure/recovery, and no protected view flashes before authentication.
