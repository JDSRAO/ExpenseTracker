# 002 - Add goal detail route

**Status:** pending

## Relative links

- [Plan](../plan.md)
- [001 - Add goal-tab test coverage](001-add-goal-tab-test-coverage.md)

## Goal

Create a dedicated goal detail screen that owns the complete existing context previously rendered
inside list cards.

## Scope

- Add `GoalDetail: { kind: "savings" | "debt"; goalId: string }` to
  [navigation/types.ts](../../../../../apps/mobile/src/navigation/types.ts).
- Register `GoalDetailScreen` in [App.tsx](../../../../../apps/mobile/src/App.tsx).
- Add `apps/mobile/src/screens/GoalDetailScreen.tsx`.
- Load the existing `repository.goals(workspaceId)` read model and resolve the requested goal.
- Move or reuse full funding history, monthly funding, ledger balances, allocation detail,
  shared-account context, and debt trend sections.
- Preserve existing Add Funds, Edit, and Archive behavior and confirmations.
- Include loading, missing goal, archived account, target reached, insufficient debt history,
  and repository error states.
- Keep all money presentation and calculations in the existing read-model/service boundaries.

## Verification

```powershell
pnpm --filter @expense/mobile test -- src/screens/GoalsScreen.test.tsx src/screens/GoalDetailScreen.test.tsx
pnpm --filter @expense/mobile typecheck
pnpm --filter @expense/mobile lint
```

## Completion criteria

- Both goal kinds navigate to the detail screen with stable route parameters.
- Existing full detail facts remain available after leaving the list card.
- Missing/stale goal state has a recovery action rather than a silent blank screen.
- No ledger or monetary calculation is added to the detail screen.
