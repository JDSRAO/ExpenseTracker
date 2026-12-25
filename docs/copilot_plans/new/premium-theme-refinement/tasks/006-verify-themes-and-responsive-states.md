**Status:** pending

# 006 - Verify Themes and Responsive States

[Back to plan](../plan.md)

## Prerequisites

- [004 - Restyle dashboard and entry surfaces](004-restyle-dashboard-and-entry-surfaces.md)
- [005 - Restyle ledger and supporting screens](005-restyle-ledger-and-supporting-screens.md)

## Goal

Verify light/dark rendering, contrast, text scaling, narrow layouts, accessibility, and finance
state integrity across the app.

## Verification

- `pnpm --filter @expense/ui test`
- `pnpm --filter @expense/mobile test`
- `pnpm test:accounting`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- Inspect dark/light layouts at narrow and standard widths.
- Inspect 130% text scaling or the platform equivalent.
- Inspect populated, loading, empty, error, retry, disabled, busy, and confirmation states.

## Outcomes

- Identify and fix visible overflow or clipped financial values.
- Confirm contrast for gold highlights and green primary controls.
- Confirm 44pt iOS / 48dp Android touch targets.
- Confirm reading order, screen-reader labels, modal dismissal, and reduced motion.
- Confirm no unverified visual claim is treated as passing.

## Completion criteria

- Required test commands pass.
- Critical states remain readable in both themes.
- Automated and physical verification outcomes are reported separately.
- If physical device verification is unavailable, record it as a blocker rather than as a pass.
