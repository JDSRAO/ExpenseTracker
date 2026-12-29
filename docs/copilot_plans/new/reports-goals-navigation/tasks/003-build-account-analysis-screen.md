**Status:** pending

# 003 - Build Account analysis screen

[Back to plan](../plan.md)

## Goal

Create a dedicated Account analysis screen with separate Balances and Spending views.

## Dependencies

- [001 - Update navigation contracts](001-update-navigation-contracts.md)
- [002 - Build Reports landing layout](002-build-reports-landing-layout.md)

## Scope

Add a dedicated screen under `apps/mobile/src/screens/`.
Reuse `repository.reports`, `repository.sourceAccountExpenses`, and existing account presentation
components. Keep calculations in reporting/repository packages.

## Outcomes

- Native-stack header identifies Account analysis.
- Segmented controls expose Balances and Spending.
- Balances call or reuse `ACCOUNT_BALANCE` presentation and identify values as current balances.
- Spending uses the existing source-account expense report for the shared selected period.
- Account activity may be included as a third segment only if it reuses existing activity data
  without changing report semantics.
- A secondary Manage accounts action opens the existing account management route.

## Test-first step

Add or update an Account analysis test file to assert:

- Balances and Spending segments are present.
- Switching segments loads the correct report contract.
- The period label is visible.
- Manage accounts opens the existing route.
- Empty and unavailable states remain explanatory.

Run:

`pnpm --filter @expense/mobile test -- src/screens/AccountAnalysisScreen.test.tsx`

The test should fail until the route and screen exist.

## Completion criteria

- Both required segments work and preserve exact reporting values.
- No money arithmetic is added to React Native.
- Back navigation returns to Reports.
- Workspace changes reset or reload stale state.
- The focused mobile test passes.
