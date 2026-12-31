**Status:** pending

# 002 - Create Reusable Finora Brand Assets

[Back to plan](../plan.md)

## Prerequisites

- [001 - Define the Finora Brand Contract](001-define-finora-brand-contract.md)

## Goal

Create a coherent orbit mark and Finora wordmark asset set suitable for app icon, adaptive icon,
splash, UI, export, and store use.

## Files and packages to inspect

- [app.json](../../../../../apps/mobile/app.json)
- [existing mobile assets](../../../../../apps/mobile/assets/)
- [reconcile-loop.svg](../../../../../apps/mobile/assets/reconcile-loop.svg)
- [iOS/Android icon conventions](../../../../../docs/mobile-ui-ux-audit-2026-12-23.md)

## Outcomes

- Continuous-line single-orbit mark and regular-weight Finora wordmark.
- Gold-on-charcoal app icon and reverse mark variants only where contrast remains valid.
- Expo app icon, Android foreground asset, splash asset, and monochrome/adaptive variants.
- SVG master assets with exported PNG sizes required by Expo/native builds.
- Asset-license and source metadata.
- Store screenshot guidance, without claiming an asset is shipped until generated and verified.

## Verification

- Inspect assets at 16, 24, 48, 1024, and corresponding Android adaptive-icon sizes.
- Inspect wordmark and mark against light and dark surfaces.
- Confirm the app icon contains no clipped orbit path or unreadable wordmark at small sizes.
- `pnpm build:apk` if Android verification is required for the final implementation.

## Completion criteria

- The mark remains recognizable at app-icon and launcher sizes.
- The wordmark remains readable at splash and store-asset sizes.
- Gold/charcoal contrast is present and not state-coded.
- Assets are stored in existing mobile asset conventions and referenced by configuration.
