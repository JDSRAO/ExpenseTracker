**Status:** blocked

# 005 - Rename App Configuration and Native Identifiers

[Back to plan](../plan.md)

## Prerequisites

- [001 - Define the Finora Brand Contract](001-define-finora-brand-contract.md)
- [002 - Create Reusable Finora Brand Assets](002-create-finora-brand-assets.md)

## Goal

Rename the public app configuration and native package identity consistently, with explicit
migration and compatibility guidance.

## Files and packages to inspect

- [app.json](../../../../../apps/mobile/app.json)
- [Android settings.gradle](../../../../../apps/mobile/android/settings.gradle)
- [Android build.gradle](../../../../../apps/mobile/android/app/build.gradle)
- Android package source under [apps/mobile/android/app/src/main/java/](../../../../../apps/mobile/android/app/src/main/java/)
- [apps/mobile/README.md](../../../../../apps/mobile/README.md)

## Outcomes

- Set Expo public name to “Finora”.
- Set Expo slug to `finora`.
- Set Android application ID and namespace to `com.finora.app` unless implementation discovers a
  store/signing constraint requiring the approved plan to change.
- Move Android package sources from `com.expensetracker.app` to the approved Finora package.
- Set Android/iOS icon and adaptive/splash assets to Finora variants.
- Document that package rename changes update identity and may require a new store/listing process.
- Update native root-name and app display-name metadata.

## Verification

- `pnpm build:apk`
- `pnpm typecheck`
- `pnpm lint`
- Android package identifier source audit.

## Completion criteria

- No stale public name or old Android package identifier remains in active app configuration.
- The Android build completes with the renamed package.
- Package migration risk is recorded in release documentation.

## Blocker

The implementation and source audit are complete, but `pnpm build:apk` cannot complete in the
current environment because Docker is unavailable or its daemon is not running. This task remains
blocked until an Android/Docker environment can execute the required APK build.
