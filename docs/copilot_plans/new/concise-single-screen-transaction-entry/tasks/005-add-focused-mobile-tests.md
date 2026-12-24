# 005 - Add focused mobile tests

**Status:** pending

[Back to plan](../plan.md)

## Prerequisites

- [002 - Add transaction-type selector](002-add-transaction-type-selector.md)
- [003 - Consolidate entry layout](003-consolidate-entry-layout.md)
- [004 - Improve review confirmation](004-improve-review-confirmation.md)

## Goal

Create deterministic mobile coverage for the refined entry interaction and all existing recovery
paths.

## Scope

- Test top-tab tap and swipe behavior.
- Test More-sheet card selection and cancel.
- Test compatible value preservation and incompatible resets.
- Test hidden validation expansion and first-error navigation.
- Test repeat drafts and unavailable selections.
- Test receipt staging and submission failure.
- Test text scaling, narrow layout, and keyboard behavior where the test environment allows.

## Verification commands

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test:accounting`

## Completion criteria

- Existing Fast Entry tests remain green.
- Added tests fail for stale type state or hidden validation regressions.
- No test relies on floating-point money calculations.
- The suite covers all five supported types.
