# 001 - Verify platform APIs and lock contract

**Status:** pending

Plan: [On-device privacy controls](../plan.md)

## Goal and scope

Verify Expo/platform support and specify the local authentication, background, preview-redaction, timeout, and failure contract.

## Prerequisites and verified files

No prerequisites. Inspect `apps/mobile/package.json`, `apps/mobile/src/App.tsx`, `apps/mobile/src/state/FinanceProvider.tsx`, and `apps/mobile/src/screens/SettingsScreen.tsx`.

## Outcomes and invariants

- Verify supported Android/iOS APIs, Expo SDK compatibility, app-switcher redaction support, and OS credential fallback.
- Set the approved timeout to one minute after background; redact immediately on background.
- Define unavailable/denied/cancelled behavior and ensure reauthentication never discards in-progress drafts.
- Store no biometric data or reusable authentication secret; make no data-at-rest encryption claim.
- Add a dependency only after API and platform/licensing support is verified.

## Tests and documentation

No product code is expected in this decision task. Produce a short, reviewable compatibility and lifecycle contract covering both platforms; if a state-transition test spike is needed to verify an API assumption, run `pnpm --filter @expense/mobile test`, `pnpm typecheck`, and `pnpm lint`.

## Completion criteria

The API, fallback, timeout, and platform redaction behavior are explicit and safe to implement on both supported platforms.
