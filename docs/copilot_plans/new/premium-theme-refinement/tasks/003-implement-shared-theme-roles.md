**Status:** pending

# 003 - Implement Shared Theme Roles

[Back to plan](../plan.md)

## Prerequisites

- [001 - Define theme token roles](001-define-theme-token-roles.md)
- [002 - Audit theme and component usage](002-audit-theme-and-component-usage.md)

## Goal

Implement the approved theme and update shared components, without changing data or navigation.

## Files and packages to inspect

- [theme.tsx](../../../../../packages/ui/src/theme.tsx)
- [components.tsx](../../../../../packages/ui/src/components.tsx)
- [index.ts](../../../../../packages/ui/src/index.ts)
- [app.json](../../../../../apps/mobile/app.json)

## Outcomes

- Add or refine shared palette roles and highlight semantics.
- Theme buttons, fields, dropdowns, hero surfaces, ledger rows, FAB, navigation chrome, and loading
  indicators consistently.
- Preserve existing `primary`, `success`, `warning`, `danger`, and muted text meaning.
- Keep gold as a highlight and avoid gold-only status communication.
- Update platform navigation-bar/app configuration if required.

## Verification

- `pnpm --filter @expense/ui typecheck`
- `pnpm --filter @expense/ui lint`
- `pnpm --filter @expense/ui test`
- `pnpm --filter @expense/mobile test`

## Completion criteria

- Shared components render with both theme modes.
- Tests cover primary, secondary, disabled, busy, selected, danger, and highlight states.
- No money calculations or accounting behavior enter `@expense/ui`.
