# 005 - Consolidate capacity and accessibility states

**Status:** pending

## Relative links

- [Plan](../plan.md)
- [002 - Add goal detail route](002-add-goal-detail-route.md)
- [003 - Redesign savings goal cards](003-redesign-savings-goal-cards.md)
- [004 - Redesign debt goal cards](004-redesign-debt-goal-cards.md)

## Goal

Make the shared-account overview, card hierarchy, states, and native interactions visually and
functionally coherent.

## Scope

- Consolidate shared-account allocation capacity into one top-level summary.
- Preserve allocated, available, and shortfall meanings with text plus non-color indicators.
- Add or refine native 44–48 dp touch targets and visible pressed/focus behavior.
- Prevent card text and overflow controls from becoming ambiguous screen-reader elements.
- Define loading, error, empty, archived-account, target-reached, insufficient-history, and
  shortfall copy and recovery.
- Verify dynamic text wrapping and no fixed-point font-size assumptions.
- Ensure progress bars use accessible labels that expose percentage and exact labels.

## Verification

```powershell
pnpm --filter @expense/mobile test -- src/screens/GoalsScreen.test.tsx src/screens/GoalDetailScreen.test.tsx
pnpm --filter @expense/mobile typecheck
pnpm --filter @expense/mobile lint
```

## Completion criteria

- Shared-account capacity is not duplicated in individual goal cards.
- Every actionable element has an accessible label and a clear meaning.
- Status is communicated by text and shape/color together.
- Large text and narrow native layouts preserve primary name, target, progress, and action.
