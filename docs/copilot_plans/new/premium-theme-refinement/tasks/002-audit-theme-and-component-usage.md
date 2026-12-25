**Status:** pending

# 002 - Audit Theme and Component Usage

[Back to plan](../plan.md)

## Prerequisites

- [001 - Define theme token roles](001-define-theme-token-roles.md)

## Goal

Find theme bypasses and identify the smallest set of shared/component changes needed for both
themes.

## Files and packages to inspect

- [components.tsx](../../../../../packages/ui/src/components.tsx)
- [App.tsx](../../../../../apps/mobile/src/App.tsx)
- All mobile screen and component files containing hard-coded hex colors.
- Existing visual-system tasks and implementation for reused primitives.

## Outcomes

- Inventory hard-coded colors that affect user-visible surfaces or text.
- Identify navigation, modal, bottom-tab, status-bar, and navigation-bar theme integration.
- Separate shared component fixes from screen-specific refinements.
- Confirm that no additional component library is needed.

## Verification

- `pnpm --filter @expense/mobile typecheck`
- `pnpm --filter @expense/mobile lint`
- `pnpm --filter @expense/mobile test`

## Completion criteria

- The affected usage list is complete enough to implement without repeated discovery.
- Every hard-coded theme bypass is assigned to shared UI or a named affected screen.
- No proposed change alters finance behavior or navigation structure.
