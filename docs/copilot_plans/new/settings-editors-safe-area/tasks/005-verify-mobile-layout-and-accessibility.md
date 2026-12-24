**Status:** pending

# 005 - Verify Mobile Layout and Accessibility

[Back to plan](../plan.md)

## Dependencies

- [001 - Establish safe-area shell](001-establish-safe-area-shell.md)
- [002 - Categorize Settings and add About](002-categorize-settings-and-add-about.md)
- [003 - Add account editor route](003-add-account-editor-route.md)
- [004 - Add budget editor route](004-add-budget-editor-route.md)

## Goal

Verify navigation, text scaling, theme, safe-area, editor, and confirmation behavior across
platform and accessibility states.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`
- `pnpm --filter @expense/mobile build`
- `pnpm test`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test:accounting`
- Android/iOS layout verification on available emulators or devices

## Outcomes

- Settings and editor routes remain reachable at narrow and wide widths.
- Dynamic text/200% scaling keeps essential actions reachable.
- Notification/status, cutouts, gesture, and navigation areas do not overlap content.
- Light, dark, and system themes remain readable and respect system bars.
- Unsaved-change confirmations have correct roles and consequences.
- Back navigation and Android hardware back do not bypass unsaved-change protection.
- All direct route registrations and navigation parameters remain valid.

## Completion criteria

- Automated verification passes or the exact missing device/screen-reader check is recorded.
- No active control is clipped or covered in edge-to-edge layouts.
- No accounting invariant is changed by UI work.
