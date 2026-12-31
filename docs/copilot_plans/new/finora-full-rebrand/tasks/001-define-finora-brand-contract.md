**Status:** done

# 001 - Define the Finora Brand Contract

[Back to plan](../plan.md)

## Prerequisites

None.

## Goal

Create the exact design-contract source for Finora: palette roles, typography, logo usage,
copy tone, identifiers, and accessibility boundaries.

## Files and packages to inspect

- [theme.tsx](../../../../../packages/ui/src/theme.tsx)
- [visualRoles.ts](../../../../../packages/ui/src/visualRoles.ts)
- [app.json](../../../../../apps/mobile/app.json)
- [Android build.gradle](../../../../../apps/mobile/android/app/build.gradle)
- [Android settings.gradle](../../../../../apps/mobile/android/settings.gradle)
- [roadmap.md](../../../../../docs/roadmap.md)

## Outcomes

- Record exact gold, charcoal, sage, red, text, surface, border, and disabled token values.
- Document WCAG contrast pairs and text/icon-state rules.
- Define Inter weights and platform text-role mapping with native fallback.
- Define the orbit and wordmark clear-space, minimum size, and approved/forbidden usage.
- Define warm, direct copy examples for success, retry, correction, destructive, and disabled states.
- Define recommended identifiers: Expo slug `finora`, Android application ID `com.finora.app`,
  and an iOS bundle identifier to be documented consistently.
- Package-name assumptions and migration risk are explicit.

The exact contract source is [Finora Brand Contract](../../../../finora-brand-contract.md).

## Verification

- `pnpm --filter @expense/ui typecheck`
- `pnpm --filter @expense/ui lint`
- `pnpm --filter @expense/ui test`

## Completion criteria

- Every new role has a concrete value or documented derivation.
- Gold is not assigned success, warning, or danger meaning.
- Sage is positive-state-only.
- Warm red is negative/error-only.
- Package-name assumptions and migration risk are explicit.
