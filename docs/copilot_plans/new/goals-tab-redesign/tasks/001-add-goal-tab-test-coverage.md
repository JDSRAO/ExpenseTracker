# 001 - Add goal-tab test coverage

**Status:** pending

## Relative links

- [Plan](../plan.md)
- No prerequisites.

## Goal

Define the test-first behavior for the redesigned Goals tab and dedicated goal detail route.

## Scope

Update [GoalsScreen.test.tsx](../../../../../apps/mobile/src/screens/GoalsScreen.test.tsx) before the
production UI changes.

Add or update assertions for:

- Savings cards show goal name, target amount, progress, percentage, and remaining amount.
- Debt cards show goal name, current/remaining liability context and target progress.
- Tapping a card or explicit detail affordance opens `GoalDetail` with `goalId` and `kind`.
- Savings Add Funds opens `GoalFunding` for the selected goal.
- Edit and Archive remain available through the approved accessible overflow/action affordance.
- Funding, overflow, and detail controls do not expose nested ambiguous press behavior.
- The existing funding history and monthly funding copy is absent from the list cards.
- Archived-account and target-reached states are not misleading.

## Verification

Run before implementation and confirm the new tests fail for the missing detail route/compact UI:

```powershell
pnpm --filter @expense/mobile test -- src/screens/GoalsScreen.test.tsx
```

## Completion criteria

- The test file expresses the redesigned list behavior and detail navigation contract.
- The test run fails because the new behavior is not implemented, not because of a broken fixture.
- Existing archive and funding assertions remain intact or are updated with the new menu action.
