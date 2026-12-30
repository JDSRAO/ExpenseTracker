# 004 - Redesign debt goal cards

**Status:** pending

## Relative links

- [Plan](../plan.md)
- [001 - Add goal-tab test coverage](001-add-goal-tab-test-coverage.md)
- [002 - Add goal detail route](002-add-goal-detail-route.md)

## Goal

Replace debt list cards with concise target-liability summaries and route full debt context to detail.

## Scope

- Modify [GoalsScreen.tsx](../../../../../apps/mobile/src/screens/GoalsScreen.tsx).
- Render name, target liability progress, remaining debt or target-reached status, progress bar,
  overflow/action affordance, and detail navigation.
- Remove full starting/current/target rows and trend bars from the list card.
- Keep credit, zero-liability, regression, and archived-account states explicit in compact copy.
- Move trend, insufficient-history, baseline, and account context to the detail screen.
- Do not invent or add any debt funding/payment control.

## Verification

```powershell
pnpm --filter @expense/mobile test -- src/screens/GoalsScreen.test.tsx
pnpm --filter @expense/mobile typecheck
pnpm --filter @expense/mobile lint
```

## Completion criteria

- Debt cards identify target progress and remaining/target-reached status.
- Debt list cards contain no full trend or detailed balance table.
- Regression and account-unavailable states remain readable and non-color-dependent.
- Tapping and the overflow/detail affordance work independently.
