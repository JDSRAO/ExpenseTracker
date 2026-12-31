**Status:** done

# 007 - Verify the Complete Rebrand

[Back to plan](../plan.md)

## Prerequisites

- [003 - Implement Shared Theme and Typography](003-implement-finora-theme.md)
- [004 - Apply the Finora Identity to Mobile Surfaces](004-apply-finora-mobile-identity.md)
- [005 - Rename App Configuration and Native Identifiers](005-rename-app-identifiers.md)
- [006 - Rebrand Exports and Release Metadata](006-rebrand-exports-and-release.md)

## Goal

Verify the complete Finora rebrand across automated tests, assets, package builds, accessibility,
exports, and finance invariants.

## Outcomes

- Inspect dark/light key surfaces at standard and narrow widths.
- Inspect 130% text scaling and platform equivalent font scales.
- Verify 44pt iOS / 48dp Android touch targets and accessible state labels.
- Verify icon, adaptive icon, splash, and mark variants at shipped sizes.
- Verify export and backup compatibility.
- Verify package-name consistency across active configuration and native source.
- Separate automated verification from unavailable physical-device verification.

## Verification

- `pnpm --filter @expense/ui test`
- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/import-export test`
- `pnpm test:accounting`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- `pnpm build:apk`

## Completion criteria

- Required verification commands pass.
- No AC1–AC7 acceptance criterion remains unverified.
- Physical-device-only limitations are reported as blockers, not passes.
- No accounting behavior or persisted data regression is introduced.

## Blocker

Resolved: the emulator package build and installation completed. The package identity audit
confirmed `com.finora.app`, app label `Finora`, and launchable activity
`com.finora.app/.MainActivity`. The app was foregrounded successfully on Android 17.

Automated workspace verification passed for typecheck, lint, UI/mobile/import-export tests,
accounting invariants, and the full test suite.
