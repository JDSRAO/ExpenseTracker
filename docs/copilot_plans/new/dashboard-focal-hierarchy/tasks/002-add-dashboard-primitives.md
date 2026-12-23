**Status:** pending

# 002 - Add Dashboard Primitives

[Back to plan](../plan.md)

## Dependencies

- [001 - Audit dashboard hierarchy](001-audit-dashboard-hierarchy.md)

## Goal

Add only the shared visual primitives needed for the dashboard hierarchy.

## Files and packages to inspect

- [components.tsx](../../../../../packages/ui/src/components.tsx)
- [theme.tsx](../../../../../packages/ui/src/theme.tsx)
- [index.ts](../../../../../packages/ui/src/index.ts)
- [DashboardScreen.tsx](../../../../../apps/mobile/src/screens/DashboardScreen.tsx)

## Outcomes

- Add or refine a hero surface role.
- Add a compact metric-strip primitive if justified by the audit.
- Add a grouped-section or ledger-row primitive if needed.
- Preserve existing card behavior for unrelated screens.
- Keep UI primitives free of money calculations.
- Preserve accessibility and reduced-motion behavior.

## Verification

- `pnpm --filter @expense/ui typecheck`
- `pnpm --filter @expense/ui lint`
- `pnpm --filter @expense/ui test`
- `pnpm typecheck`

## Completion criteria

- Primitive APIs are typed and reusable.
- Existing shared components remain compatible.
- No finance calculation appears in React Native or `@expense/ui`.
