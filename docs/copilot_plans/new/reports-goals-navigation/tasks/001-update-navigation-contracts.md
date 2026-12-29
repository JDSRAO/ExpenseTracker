**Status:** pending

# 001 - Update navigation contracts

[Back to plan](../plan.md)

## Goal

Replace the Accounts bottom tab with Goals and add the dedicated Account analysis route.

## Primitives and dependencies

- No prerequisites.
- Inspect [apps/mobile/src/App.tsx](../../../../../apps/mobile/src/App.tsx),
  [apps/mobile/src/navigation/types.ts](../../../../../apps/mobile/src/navigation/types.ts),
  [apps/mobile/src/App.navigation.test.tsx](../../../../../apps/mobile/src/App.navigation.test.tsx),
  and [apps/mobile/src/layoutVerification.test.ts](../../../../../apps/mobile/src/layoutVerification.test.ts).

## Outcomes

- `TabsParamList` contains Reports, Transactions, Budgets, Goals, and Workspace.
- The Goals tab renders `GoalsScreen`.
- `RootStackParamList` contains `AccountAnalysis` with an optional initial-segment parameter.
- Account and category management routes remain unchanged.
- The existing Accounts route remains available only where direct management/nested navigation
  needs it; it is no longer a primary bottom tab.

## Test-first step

Before implementation, update:

- `apps/mobile/src/App.navigation.test.tsx` to assert the Goals tab and Account analysis route.
- `apps/mobile/src/layoutVerification.test.ts` to assert exactly five tabs.

Run:

`pnpm --filter @expense/mobile test -- src/App.navigation.test.tsx src/layoutVerification.test.ts`

The change should fail because the navigation contracts do not yet contain Goals or
`AccountAnalysis`.

## Completion criteria

- Navigation types compile.
- The test suite confirms exactly five tabs.
- Goals opens the existing Goals screen.
- Account analysis is registered in the root stack.
- Existing direct routes remain registered.
- `pnpm --filter @expense/mobile typecheck` passes.
