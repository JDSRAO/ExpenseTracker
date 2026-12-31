**Status:** completed

# Finora Full Rebrand

## Goal

Replace the current “Expense Tracker” product identity with Finora across the app, launch assets,
configuration, exports, repository-facing metadata, and app-store copy while preserving existing
finance behavior and data compatibility.

## User value

Users receive a distinctive, calm, trustworthy Personal Finance OS with a consistent name,
premium neutral-gold visual system, and clear financial states. The rebrand should feel like a
coherent product rather than an overlay of name and icon changes.

## Scope

- Define exact Finora theme tokens, text roles, and accessibility constraints.
- Bundle Inter and preserve native system-font fallback behavior.
- Create the continuous-line orbit mark, regular-weight Finora wordmark, app icon, adaptive icon,
  splash assets, and reusable brand variants.
- Apply the identity to navigation, Overview, Transactions, Budgets, Accounts, Reports, Settings,
  entry flows, dialogs, empty/error states, and exports.
- Rename public app configuration and app/package identifiers.
- Replace visible “Expense Tracker” copy and update XLSX/PDF/backup metadata.
- Prepare app-store name, short description, screenshot copy guidance, privacy-policy alignment,
  and release-checklist assets.
- Verify visual, accessibility, export, package, and finance invariants.

## Explicit exclusions

- No accounting, ledger, database, migration, report calculation, import, or sync behavior.
- No cloud synchronization, authentication, bank connection, or multi-device product claims.
- No external app-store submission or payment-account work.
- No changes to existing backup format identifiers unless compatibility review proves a public
  name change is safe.
- No roadmap status change.

## Assumptions and open decisions

- “Finora” is the public name; “Personal Finance OS” is the category; the tagline is “Your
  financial life, in focus.”
- Inter is the brand UI font; native system text roles remain the fallback and accessibility path.
- Champagne gold `#D6B36A` remains a primary action and premium emphasis.
- Deep near-black surfaces `#050505`, `#101010`, and `#1A1A1A` remain the dark foundation.
- Sage green is reserved for positive states. Warm red remains the error and negative state.
- The Android application ID is to be renamed; a recommended identifier is `com.finora.app`.
- The Expo slug is to be renamed to `finora`.
- iOS native project configuration is generated later by Expo and will receive a bundle identifier
  derived consistently with the Android/package decision.
- Package-ID rename is treated as a new app identity and may affect installed-app updates or store
  listing migration. The implementation must document that trade-off before release.

## Current behavior

The app is branded as “Expense Tracker” in [app.json](../../../../apps/mobile/app.json),
[SettingsScreen.tsx](../../../../apps/mobile/src/screens/SettingsScreen.tsx), startup copy, native
Android configuration, README files, and export metadata. It currently uses a shared theme in
[theme.tsx](../../../../packages/ui/src/theme.tsx), a `NotoSans-Regular.ttf` asset, and fixed visual
text sizes in shared UI components.

The existing dark and light themes already define near-black surfaces and restrained gold roles.
The approved direction replaces green as the light-mode primary with gold in both modes, using
sage only for positive outcomes. Existing finance behavior remains the source of truth.

## Proposed architecture

- `@expense/ui` owns the shared theme tokens, typography primitives, and reusable UI components.
- Mobile screens compose ledger/report services and remain free of monetary calculations.
- Expo configuration owns public app name, slug, icon, splash, and appearance metadata.
- Native Android/iOS configuration owns package/bundle identifiers and app icons/adaptive icons.
- `@expense/import-export` owns outward-facing export and PDF/backup metadata.
- Documentation owns the brand system, app-store copy, asset variants, and release checklist.

## End-to-end UX flow

- Launch: deep-charcoal splash and gold orbit/wordmark identity.
- Top-level navigation: one consistent Finora brand treatment, with gold for primary and selected
  actions and text/icon labels for every state.
- Entry: warm, direct labels and gold save actions; validation remains adjacent to fields.
- Positive outcomes: sage plus text/icons; no color-only success indication.
- Negative/error outcomes: warm red plus text/icons and a clear recovery action.
- Settings/About: Finora name, category, tagline, version, and privacy/offline behavior.
- Export/share: Finora identity in outward-facing filenames, metadata, headings, and footers.
- App store: clear description of local-first personal-finance functionality without cloud or
  bank-sync claims.

Loading, empty, retry, confirmation, destructive, disabled, busy, and large-text states remain
explicit and readable. Package-ID rename must not alter workspace or database behavior.

## Risks and recovery

- Light-mode gold contrast can fail; exact text/icon pairs and contrast tests are required.
- A single-line orbit mark can lose detail at small sizes; test icon and adaptive-icon sizes.
- Inter could alter wrapping and financial-value widths; use scalable text roles and 130% text
  scaling checks.
- Renaming Android IDs can break updates or platform signing assumptions; test an install/build
  migration and document store consequences.
- Changing user-facing export names can break scripts or unsupported assumptions; preserve backup
  format IDs and compatibility tests.
- Brand copy must not imply cloud encryption, bank synchronization, or device protection that is
  not implemented.

## Ordered tasks

Safe parallel groups and dependencies:

1. [001 - Define the Finora brand contract](tasks/001-define-finora-brand-contract.md)
2. [002 - Create reusable Finora brand assets](tasks/002-create-finora-brand-assets.md)
3. [003 - Implement shared theme and typography](tasks/003-implement-finora-theme.md), which
   depends on task 001.
4. [004 - Apply the identity to mobile surfaces](tasks/004-apply-finora-mobile-identity.md), which
   depends on tasks 001 and 003.
5. [005 - Rename app configuration and native identities](tasks/005-rename-app-identifiers.md),
   which depends on tasks 001 and 002.
6. [006 - Rebrand exports and release metadata](tasks/006-rebrand-exports-and-release.md), which
   depends on tasks 001 and 002.
7. [007 - Verify the complete rebrand](tasks/007-verify-finora-rebrand.md), which depends on tasks
   003, 004, 005, and 006.
8. [008 - Complete and archive the plan](tasks/008-complete-and-archive-plan.md), which depends on
   every preceding task.

Tasks 002 and the planning portion of 001 can proceed independently. Tasks 004 and 005/006 can
start together after their direct prerequisites.

## Feature acceptance criteria

- **AC1:** Finora, the category, and tagline are represented consistently in public branding.
- **AC2:** Gold is the primary action in both themes; sage is positive-only; warm red is
  negative/error-only.
- **AC3:** The orbit mark, wordmark, app icon, and adaptive icon are usable at shipped sizes.
- **AC4:** Inter works across core screens with native fallback and text scaling without clipping
  financial values.
- **AC5:** Product-name text and outward-facing export metadata no longer present old branding
  unintentionally.
- **AC6:** Expo and native identifiers are consistent, and the rename risk is documented.
- **AC7:** Existing accounting behavior, persisted format compatibility, and report/export data
  remain unchanged.

## Traceability

| Acceptance criterion | Tasks | Verification |
| --- | --- | --- |
| AC1 | [001](tasks/001-define-finora-brand-contract.md), [004](tasks/004-apply-finora-mobile-identity.md), [006](tasks/006-rebrand-exports-and-release.md) | Source audit, app-store copy review, export fixtures |
| AC2 | [001](tasks/001-define-finora-brand-contract.md), [003](tasks/003-implement-finora-theme.md), [004](tasks/004-apply-finora-mobile-identity.md) | Theme tests, contrast checks, mobile tests |
| AC3 | [002](tasks/002-create-finora-brand-assets.md), [005](tasks/005-rename-app-identifiers.md), [007](tasks/007-verify-finora-rebrand.md) | Asset-size/format inspection and visual checks |
| AC4 | [003](tasks/003-implement-finora-theme.md), [004](tasks/004-apply-finora-mobile-identity.md), [007](tasks/007-verify-finora-rebrand.md) | Mobile tests, 130% text scaling, narrow layouts |
| AC5 | [004](tasks/004-apply-finora-mobile-identity.md), [006](tasks/006-rebrand-exports-and-release.md) | Repository copy audit and export tests |
| AC6 | [001](tasks/001-define-finora-brand-contract.md), [005](tasks/005-rename-app-identifiers.md), [007](tasks/007-verify-finora-rebrand.md) | Identifier source audit and Android build |
| AC7 | [006](tasks/006-rebrand-exports-and-release.md), [007](tasks/007-verify-finora-rebrand.md) | Accounting suite, export tests, mobile tests |
