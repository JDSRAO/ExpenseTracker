**Status:** pending

# 005 - Verify Navigation Layout

[Back to plan](../plan.md)

## Dependencies

- [002 - Recompose primary tabs](002-recompose-primary-tabs.md)
- [003 - Add Settings entry point](003-add-settings-entry-point.md)
- [004 - Add navigation tests](004-add-navigation-tests.md)

## Goal

Verify navigation at narrow widths, text-scaling levels, themes, and platform conventions.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- Inspect 320px/390px-style phone layouts.
- Inspect 130% text scaling or the platform equivalent.
- Inspect dark/light themes and safe areas.

## Outcomes

- Confirm five tab labels remain readable and untruncated.
- Confirm touch targets meet iOS/Android guidance.
- Confirm Settings replacement remains accessible.
- Confirm active selected state remains visible without color alone.
- Confirm back navigation and sheet close behavior work.

## Completion criteria

- All required commands pass or have a repository-specific recorded blocker.
- No primary route is hidden or clipped.
- Navigation remains platform-recognizable.
