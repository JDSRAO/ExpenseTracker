# 006 - Verify UX and update documentation

**Status:** pending

## Relative links

- [Plan](../plan.md)
- [003 - Redesign savings goal cards](003-redesign-savings-goal-cards.md)
- [004 - Redesign debt goal cards](004-redesign-debt-goal-cards.md)
- [005 - Consolidate capacity and accessibility states](005-consolidate-capacity-and-states.md)

## Goal

Run the complete relevant verification and record the UX design intent in repository documentation.

## Scope

- Run focused mobile tests and verify no old inline-detail assumptions remain.
- Run `pnpm test:accounting` because this plan touches goal UX and repository guidance requires
  accounting verification for goal behavior changes.
- Run workspace typecheck and lint.
- Review native layout on Android and iOS-equivalent shapes, including dark theme and large text
  where device tooling permits.
- Update relevant docs/ADR/user documentation only if this implementation adds a durable
  assumption or navigation contract. The redesign itself does not alter accounting rules.

## Verification

```powershell
pnpm --filter @expense/mobile test -- src/screens/GoalsScreen.test.tsx src/screens/GoalDetailScreen.test.tsx
pnpm test:accounting
pnpm typecheck
pnpm lint
pnpm test
```

## Completion criteria

- Focused tests, accounting tests, typecheck, lint, and workspace tests pass.
- No goal or accounting calculation moved into React Native.
- Native touch target and text scaling review findings are resolved or explicitly documented.
- Relevant documentation describes the Goals tab/detail split without changing accounting semantics.
