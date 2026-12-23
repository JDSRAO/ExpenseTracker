**Status:** pending

# 006 - Add Mobile Recovery Tests

[Back to plan](../plan.md)

## Dependencies

- [003 - Harden repository initialization](003-harden-repository-initialization.md)
- [005 - Update mobile recovery states](005-update-mobile-recovery-states.md)

## Goal

Cover provider retry and primary-screen recovery behavior without changing accounting behavior.

## Files and packages to inspect

- Existing provider and screen tests under [apps/mobile/src](../../../../../apps/mobile/src).
- [DashboardScreen.test.tsx](../../../../../apps/mobile/src/screens/DashboardScreen.test.tsx)
- [AccountsScreen.test.tsx](../../../../../apps/mobile/src/screens/AccountsScreen.test.tsx)
- [ReportsScreen.test.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.test.tsx)

## Outcomes

- Test initialization success after a first transient failure.
- Test permanent migration failure.
- Test primary UI copy and retry actions.
- Test that entry save remains unavailable while account/category choices cannot load.
- Test that raw SQL text is not primary screen copy.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm --filter @expense/database test`
- `pnpm test:accounting`

## Completion criteria

- Focused tests fail without the recovery behavior.
- Tests cover retry success and permanent failure rather than only happy state.
- Tests do not assert implementation-only constants or unrelated framework behavior.
