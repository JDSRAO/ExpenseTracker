# On-device privacy controls

**Status:** planned

## Goal and user value

Reduce casual exposure of sensitive financial information when the device is unattended or the app is backgrounded.

## Scope and exclusions

Provide an opt-in local OS device-authentication lock with a one-minute inactivity timeout and immediate app-switcher preview redaction on background. Keep core workflows offline and provide clear failure/recovery states.

Exclude account sign-in, cloud identity, remote services, database/file encryption, notification redaction (no notification feature is included), and claims that this replaces device security.

## Assumptions and open questions

- Use the operating system's authentication UI, with secure device-credential fallback when supported.
- If device authentication is unavailable, do not enable the lock; explain why and retain preview redaction where the platform supports it.
- Lock settings are local preferences; never store biometric material or credentials in the app.
- Re-authentication timeout is one minute from backgrounding; preview redaction applies immediately.

## Current behavior and source of truth

`apps/mobile/src/App.tsx` owns navigation, `apps/mobile/src/state/FinanceProvider.tsx` owns repository context, and `apps/mobile/src/screens/SettingsScreen.tsx` owns local settings. `apps/mobile/package.json` has no local-authentication or screen-capture package. The app currently has no app-lock or app-switcher redaction flow.

## Proposed architecture and data flow

Keep authentication and lifecycle enforcement in the mobile shell, outside finance domain/ledger packages. Verify a supported Expo-compatible OS-auth API and platform redaction capability before changing dependencies. Store only the user's lock preference in local settings; re-check lock state on resume using `AppState`. A successful device-auth result reveals navigation; cancellation/failure retains the shield. No network call or database migration is needed.

## End-to-end flow and states

1. Settings explains the optional lock, one-minute delay, and limits; user enables it through device authentication.
2. On background, sensitive app-switcher preview is covered immediately and the timeout begins.
3. On resume after the timeout, show a labeled lock screen; success restores the prior route, while failure/cancel keeps finance screens covered and offers retry.
4. Picker/camera/system-auth interruptions retain drafts and follow the same timeout policy.
5. Unsupported device authentication produces a disabled explanation; user can still enable preview redaction.

## Risks and verification

Test Android/iOS foreground/background transitions, cold starts, system dialogs, picker handoff, denied/cancelled auth, unavailable device credential, route retention, screen-reader focus, and text scaling. Do not claim encryption; existing local SQLite and JSON backup remain unencrypted.

## Ordered tasks and dependencies

1. [001 - Verify platform APIs and lock contract](tasks/001-platform-auth-and-lock-contract.md) — independent; settle supported API/fallback and lifecycle behavior before implementation.
2. [002 - Implement local lock and preview redaction](tasks/002-local-lock-and-preview-redaction.md) — depends on task 001.
3. [003 - Verify, document, and complete](tasks/003-privacy-verification-and-docs.md) — depends on task 002.
4. [004 - Complete and archive plan](tasks/004-complete-and-archive-plan.md) — depends on tasks 001–003.

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Opt-in lock uses supported OS authentication and never stores biometric secrets. | [001](tasks/001-platform-auth-and-lock-contract.md), [002](tasks/002-local-lock-and-preview-redaction.md) | Platform contract and mobile tests verify auth lifecycle and preference-only persistence. |
| AC-02: Preview is redacted immediately; after one minute background, protected screens require successful auth. | [001](tasks/001-platform-auth-and-lock-contract.md), [002](tasks/002-local-lock-and-preview-redaction.md) | Deterministic lifecycle/timeout tests and supported-device smoke tests. |
| AC-03: Unavailable, cancelled, and failed authentication do not expose protected screens or lose drafts. | [002](tasks/002-local-lock-and-preview-redaction.md), [003](tasks/003-privacy-verification-and-docs.md) | Mobile tests cover state recovery and accessible error/retry copy. |
| AC-04: User-facing copy does not imply database or backup encryption. | [003](tasks/003-privacy-verification-and-docs.md) | Settings/privacy documentation review and tests for lock-disabled behavior. |
