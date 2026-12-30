# 003 - Redesign savings goal cards

**Status:** pending

## Relative links

- [Plan](../plan.md)
- [001 - Add goal-tab test coverage](001-add-goal-tab-test-coverage.md)
- [002 - Add goal detail route](002-add-goal-detail-route.md)

## Goal

Replace the savings list-card content with the concise visual hierarchy approved for the Goals tab.

## Scope

- Modify [GoalsScreen.tsx](../../../../../apps/mobile/src/screens/GoalsScreen.tsx).
- Render name, exact target progress label, target percentage, progress bar, remaining amount,
  Add Funds, and overflow/“View goal details” affordance.
- Remove funding history, monthly funding, ledger balance, and allocation detail from the list card.
- Keep shortfall/archived-account status compact and explicit.
- Omit Add Funds and explain the unavailable reason for archived or otherwise unusable accounts.
- Make the full card and explicit detail affordance navigate to `GoalDetail`.
- Preserve the existing 12%, 68%, and exact target examples as label patterns rather than invented data.

## Verification

```powershell
pnpm --filter @expense/mobile test -- src/screens/GoalsScreen.test.tsx
pnpm --filter @expense/mobile typecheck
pnpm --filter @expense/mobile lint
```

## Completion criteria

- Savings cards contain no funding-history or monthly-funding sections.
- Card copy identifies target progress and remaining amount before secondary context.
- Card tap and detail affordance navigate consistently.
- Add Funds, archive confirmation, and edit behavior remain unchanged.
