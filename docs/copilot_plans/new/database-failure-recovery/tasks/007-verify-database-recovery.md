**Status:** pending

# 007 - Verify Database Recovery

[Back to plan](../plan.md)

## Dependencies

- [001 - Reproduce database failure](001-reproduce-database-failure.md)
- [002 - Add migration integrity](002-add-migration-integrity.md)
- [003 - Harden repository initialization](003-harden-repository-initialization.md)
- [004 - Centralize recovery errors](004-centralize-recovery-errors.md)
- [005 - Update mobile recovery states](005-update-mobile-recovery-states.md)
- [006 - Add mobile recovery tests](006-add-mobile-recovery-tests.md)

## Goal

Verify migration safety, recovery UX, and workspace compatibility end to end.

## Verification

- `pnpm --filter @expense/database test`
- `pnpm --filter @expense/mobile test`
- `pnpm test:accounting`
- `pnpm typecheck`
- `pnpm lint`
- Live Expo web journey across dashboard, transactions, accounts, reports, and fast entry.

## Outcomes

- Confirm existing ledger rows remain readable after upgrade.
- Confirm no database recreation occurred.
- Confirm core screens load after successful recovery.
- Confirm transient retry and permanent migration states.
- Confirm no raw SQL table details appear in primary UI.

## Completion criteria

- All required commands pass or have a recorded, repository-specific blocker.
- The live web journey demonstrates successful recovery or a safe, accurate support state.
- No known data-loss path remains.
