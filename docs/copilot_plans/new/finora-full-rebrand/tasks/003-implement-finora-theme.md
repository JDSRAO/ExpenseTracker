**Status:** pending

# 003 - Implement Shared Theme and Typography

[Back to plan](../plan.md)

## Prerequisites

- [001 - Define the Finora Brand Contract](001-define-finora-brand-contract.md)

## Goal

Implement Finora's exact shared theme and Inter typography without changing finance behavior.

## Files and packages to inspect

- [theme.tsx](../../../../../packages/ui/src/theme.tsx)
- [components.tsx](../../../../../packages/ui/src/components.tsx)
- [visualRoles.ts](../../../../../packages/ui/src/visualRoles.ts)
- [mobile App.tsx](../../../../../apps/mobile/src/App.tsx)
- Existing mobile font/configuration files

## Test-first step

Add or update focused theme/component tests before implementation. The invariant is that light and
dark themes expose gold primary actions, sage positive states, warm-red danger states, and
native/fallback text behavior.

Run `pnpm --filter @expense/ui test` before implementation and confirm it fails for the missing
Finora contract. If the repository test runner has no expected failing case because the change
is not yet covered, add the deterministic test first and rerun it.

## Outcomes

- Update shared theme tokens and semantic role names.
- Set champagne gold as primary for both themes.
- Add or refine sage positive and warm-red negative/danger colors.
- Bundle Inter and map reusable text roles to scalable platform font behavior.
- Preserve native fallback, 44pt iOS / 48dp Android targets, and text scaling.
- Remove or isolate stale NotoSans usage if it is no longer part of the shipped UI.

## Verification

- `pnpm --filter @expense/ui test`
- `pnpm --filter @expense/ui typecheck`
- `pnpm --filter @expense/ui lint`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- Theme tests pass for exact Finora roles.
- No UI money calculation or ledger behavior is introduced.
- Gold primary text passes contrast in both modes.
- Sage/warm-red state meanings remain unambiguous.
