# 005 - Add layout and interaction tests

**Status:** pending

## Plan and prerequisites

- [Back to plan](../plan.md)
- Prerequisites:
  - [002 - Redesign the Overview screen](002-overview-screen.md)
  - [003 - Add the reusable floating add-transaction action](003-floating-add-action.md)
  - [004 - Redesign the Reports screen](004-reports-screen.md)

## Goal

Verify the redesigned workflows with focused mobile tests and a deterministic interaction matrix.

## Scope

- Add or update Dashboard/Overview rendering tests.
- Add FAB navigation tests.
- Update Reports interaction tests.
- Verify six-tab navigation remains registered.
- Verify no layout-only change creates a finance or report regression.
- Record device verification gaps rather than inventing device evidence.

## Tests

```bash
pnpm --filter @expense/mobile test
pnpm test:accounting
pnpm typecheck
pnpm lint
```

Required invariant coverage:

- No UI financial calculation is introduced.
- Current month, last month, and custom periods remain local-date based.
- Reports preserve exact report parameters and refund policy.
- Fast Entry navigation remains a modal stack route.
- All six existing tabs remain registered.

## Completion criteria

- Focused mobile tests pass.
- Accounting invariant suite passes.
- Typecheck and lint pass.
- Layout behavior is reviewed on Android and iOS or verification remains explicitly blocked.

## Verification

```bash
pnpm --filter @expense/mobile test
pnpm test:accounting
pnpm typecheck
pnpm lint
pnpm test
```
