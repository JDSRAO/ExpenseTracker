# Finora Brand Contract

**Status:** Approved source for planning tasks 001-007

This document is the exact presentation contract for Finora. It defines palette roles, typography,
logo usage, copy, identifiers, accessibility boundaries, and migration risk. It does not define or
change ledger behavior, database compatibility, or report calculations.

## Public identity

- **Public name:** Finora
- **Category:** Personal Finance OS
- **Tagline:** “Your financial life, in focus.”
- **Tone:** Calm, warm, direct, and human. Explain what happened and the next useful action.
- **Name styling:** Use “Finora” with a capital F. Do not expand the name to “Expense Tracker” or
  introduce alternate acronyms.

The category and tagline are descriptive framing, not a claim that Finora provides cloud sync,
bank connections, authentication, or remote encryption unless those features are implemented and
documented separately.

## Palette

### Semantic palette roles

| Role | Light value | Dark value | Use |
|---|---|---|---|
| Gold / primary | `#D6B36A` | `#D6B36A` | Primary actions, active premium emphasis, dark selected state |
| Deep gold / highlight text or icon | `#80601F` | `#D6B36A` | Text or icon emphasis on highlight and premium surfaces |
| Gold highlight surface | `#F4EBCF` | `#2A2415` | Soft gold emphasis without a gold-only state |
| `onPrimary` | `#17130A` | `#17130A` | Text and icons on the gold primary surface |
| Charcoal background | `#F7F5EF` | `#050505` | Page background |
| Charcoal surface | `#FFFFFF` | `#101010` | Cards, sheets, and primary elevated surfaces |
| Strong surface | `#EEE9DE` | `#1A1A1A` | Grouped controls and emphasized panels |
| Primary text | `#17130A` | `#F5F1E8` | Main content, labels, amounts, and headings |
| Muted text | `#625F57` | `#A7A39B` | Secondary text and metadata |
| Border | `#918879` | `#777269` | Required boundaries and separators |
| Disabled | `#777269` | `#777269` | Disabled text/icons and inactive affordances |
| Sage / success | `#2F7659` | `#83C59B` | Positive and success states only |
| Warm red / danger | `#A94438` | `#E68A80` | Negative and error states only |
| `onDanger` | `#FFFFFF` | `#17130A` | Text and icons on a danger fill |

The shared theme should expose these roles as presentation tokens. Gold is never success, warning,
or danger. Sage is positive-state-only. Warm red is negative/error-only. Warning, if a distinct
token is needed later, must remain separate and must not use gold or success green.

### Concrete light/dark derivations

- Light primary: gold surface `#D6B36A` with `#17130A` text/icons. This preserves brand consistency
  and gives a 9.27:1 contrast pair.
- Dark primary: same gold surface with `#17130A` text/icons.
- Light gold text/icon: use `#80601F`, never raw `#D6B36A`, on light surfaces.
- Dark gold text/icon: use `#D6B36A`.
- Sage text/icon: use the corresponding sage token rather than gold.
- Warm red text/icon: use the corresponding warm-red token rather than gold or sage.
- Disabled: do not lower text or icon contrast with opacity alone. Use the disabled token and
  explain why an action is unavailable when needed.

## WCAG and state rules

Contrast values below are calculated for the exact token pairs. “Non-text” means an essential icon,
control boundary, selection indicator, or state indicator.

| Pair | Contrast | Requirement |
|---|---:|---|
| `#17130A` on `#D6B36A` | 9.27:1 | Primary text/icon |
| `#80601F` on `#F4EBCF` | 4.88:1 | Light gold text/icon |
| `#80601F` on `#F7F5EF` | 5.33:1 | Light gold text/icon |
| `#17130A` on `#F7F5EF` | 16.99:1 | Light primary text |
| `#625F57` on `#F7F5EF` | 5.85:1 | Light muted text |
| `#625F57` on `#FFFFFF` | 6.38:1 | Light muted text |
| `#2F7659` on `#F7F5EF` | 4.99:1 | Light success text/icon |
| `#A94438` on `#F7F5EF` | 5.39:1 | Light danger text/icon |
| `#918879` on `#F7F5EF` | 3.21:1 | Light essential border/state boundary |
| `#F5F1E8` on `#050505` | 18.08:1 | Dark primary text |
| `#A7A39B` on `#101010` | 7.57:1 | Dark muted text |
| `#83C59B` on `#101010` | 9.45:1 | Dark success text/icon |
| `#E68A80` on `#101010` | 7.53:1 | Dark danger text/icon |
| `#777269` on `#101010` | 3.98:1 | Dark essential border/state boundary |

Accessibility boundaries:

- Normal text and icon-like glyphs must meet 4.5:1; large text (24px/18pt regular or 18.66px/14pt
  bold and larger) and essential graphical objects must meet 3:1.
- The gold primary button text/icon pair is 9.27:1.
- State must not be color-only: pair sage or warm red with a visible status word or icon and expose
  the status through accessibility text.
- Gold alone may identify premium emphasis or selection only with a text, icon, or selected state
  cue.
- Disabled controls are inactive and exempt from text contrast requirements, but labels must remain
  readable; do not rely on opacity alone. Required disabled boundaries must meet 3:1 when they
  communicate control structure.
- Destructive actions use warm red plus an explicit confirmation and recovery/undo language.
- Never place raw gold text on `#F7F5EF`, `#FFFFFF`, or `#EEE9DE`; use `#80601F`.

## Typography

### Inter role contract

Inter is the brand UI family. Bundled font files should be registered with stable family names:
`Inter-Regular`, `Inter-Medium`, `Inter-SemiBold`, and `Inter-Bold`.

| Role | Inter weight | Size / line-height | Native fallback mapping |
|---|---|---|---|
| Display/title | 700 | 28px / 35px | iOS SF Pro Display; Android Roboto |
| Heading | 700 | 18px / 23px | iOS SF Pro Display/Text; Android Roboto |
| Body | 500 | 16px / 21px | iOS SF Pro Text; Android Roboto |
| Caption | 500 | 13px / 17px | iOS SF Pro Text; Android Roboto |
| Amount | 700 | 22px / 29px | iOS SF Pro Tabular/Display; Android Roboto tabular numerals |

Semantics currently owned by `visualRoles.ts` map as follows:

| Visual role | Text role | Existing size / behavior |
|---|---|---|
| `hero` | Display/title | 28px |
| `supporting` / `groupedSection` | Heading | 18px |
| `ledgerRow` / `utilityControl` | Body | 16px |
| Caption remains explicit | Caption | 13px |

React Native should not set a locked line-height that prevents Dynamic Type reflow. Values above are
baseline ratios; line-height should scale with font size and 130% text scaling must remain readable.
Use proportional Inter scaling, avoid `adjustsFontSizeToFit` for financial values, and allow amounts
and labels to wrap or reflow instead of truncating them.

Platform fallback behavior:

- iOS: omit Inter family lookup if a face is unavailable and use the native SF Pro family.
- Android: omit Inter family lookup if a face is unavailable and use Roboto/system font.
- Expo bundling: task 003 owns registration and asset loading. The UI package must remain resilient
  to missing Inter assets.
- NotoSans-Regular is an export/report font asset, not an Inter UI fallback. It may remain until a
  separate export-font decision is made.

## Orbit and wordmark

The Finora mark is a continuous-line orbit around a stable central void. It must read as one closed
orbital system, not as interlocking circles, a planet with scattered decoration, or a finance
chart.

- **Minimum orbit-only size:** 24dp/pt; 32dp/pt or larger for app-launch and navigation use.
- **Minimum lockup height:** 32dp/pt.
- **Minimum wordmark width:** 120dp/pt.
- **Clear space:** keep empty space equal to at least 1/4 of the orbit mark's bounding diameter on
  every side. In a horizontal lockup, apply the same rule between orbit and wordmark.
- **Wordmark weight:** regular, not bold.
- **Lockup proportions:** use the approved asset variants rather than scaling the text independently.
- **App icon:** use the continuous-line orbit with enough contrast against the deep-charcoal
  adaptive-icon base.
- **Adaptive icon:** safe orbit and wordmark elements stay inside the Android safe zone; the
  foreground is not a full lockup unless the produced asset explicitly defines that treatment.

Approved:

- Orbit-only mark for compact navigation and app icons.
- Horizontal orbit plus regular-weight wordmark for launch, headers, and store assets.
- Gold orbit on dark surfaces or a deep-gold/charcoal orbit on light surfaces.

Forbidden:

- Distorting, rotating, outlining, adding shadows, or redrawing the orbit.
- Using wordmark text as a substitute for the regular-weight asset.
- Combining the orbit with the old expense-tracker name or unapproved duplicate brand names.
- Using gold as a tiny-state indicator or placing raw gold at low contrast on light surfaces.
- Placing the wordmark or lockup below the minimum size.

## Warm, direct copy

Copy should say what happened, why it matters, and what the user can do next. Avoid judgment,
shaming, urgency, and cloud-security claims.

| State | Approved copy pattern |
|---|---|
| Success | “Saved. Your transaction is up to date.” |
| Success with reversal | “Correction saved. The original entry stays in history.” |
| Retry | “We couldn’t refresh the report. Try again.” |
| Loading | “Updating your balances…” |
| Validation | “Enter an amount to continue.” |
| Correction | “This entry was replaced. Its original posting remains in history.” |
| Destructive confirmation | “Delete this budget? This cannot be undone.” |
| Destructive action | “Delete budget” |
| Cancel action | “Keep budget” |
| Disabled | “Add an account to start a budget.” |
| Empty | “No transactions in this period. Add your first entry.” |
| Offline or unavailable | “This action needs a connection. Finora can work offline, but this service is unavailable.” |
| Warning | “You’re close to this period’s limit.” |
| Negative | “This budget is over its limit.” |

Use the exact public name Finora in product and external copy. Do not use “Spendora,” “Finora
Expense Tracker,” or a double brand name.

## Identifiers

| Identifier | Exact value | Owner |
|---|---|---|
| Expo public name | `Finora` | `apps/mobile/app.json` |
| Expo slug | `finora` | `apps/mobile/app.json` |
| Android application ID | `com.finora.app` | Expo config and Android Gradle |
| Android namespace | `com.finora.app` | Android Gradle |
| Android root project name | `Finora` | Android settings |
| iOS bundle identifier | `com.finora.app` | Expo `ios.bundleIdentifier`, when iOS native config is generated |
| Package names under pnpm | `@expense/*` unless separately approved | Workspace package scope |

The Android package ID and iOS bundle ID must remain the same across Expo configuration and native
configuration. Task 005 is responsible for synchronized implementation. The iOS native project is
not currently generated, so the bundle identifier is a contract assumption, not a claim that a
native iOS project already exists.

Package rename migration risk:

- Changing the Android application ID creates a distinct installed-app identity. Existing Android
  installs do not become one of the new package automatically.
- Store update identity, signing identity, Play listing, deep links, notification registration,
  private app storage, and existing install migration must be handled explicitly.
- The Android app-private SQLite database may not be accessible to the renamed package. The app
  must preserve user data through a tested backup/restore or migration path; task 007 must verify
  the chosen migration.
- This contract requires one of: a documented pre-rebrand backup and restore migration, a supported
  Android staged data migration, or an explicit “new app identity, reinstall required” release
  decision. It must not silently recreate or discard the database.
- Changing the Expo slug affects EAS/Expo project-facing identity and update channels; it does not
  itself change SQLite or accounting data formats.
- The iOS bundle identifier, signing team, provisioning, and App Store listing must be provisioned
  consistently if native iOS is released.
- `@expense/*` workspace package names are internal build names. Renaming them is not required for
  the brand implementation and would create avoidable import churn.
- Existing backup format IDs and durable schema identifiers remain unchanged unless compatibility
  review explicitly approves a public metadata change.
