# 009 - Verify and Archive Plan

**Status:** pending

Back to [plan](../plan.md). Prerequisites: [001](001-enforce-budget-name-uniqueness.md),
[002](002-budget-editor-feedback-and-back.md), [003](003-restore-account-editor-back.md),
[004](004-remove-duplicate-stack-titles.md), [005](005-align-transactions-offset.md),
[006](006-account-actions-menu.md), [007](007-accounts-spending-bar-chart.md),
[008](008-category-spending-pie-chart.md).

## Goal

Confirm every task is done and verified, then archive the plan folder.

## Audit

1. Confirm every task file is `done` and `plan.md` is `completed`, with no `blocked` or `pending`
   entries. Use the status lifecycle in [plan](../plan.md).
2. Run from the repository root:
   - `pnpm typecheck`
   - `pnpm lint`
   - `pnpm test` (full baseline across packages)
   - `pnpm test:accounting` (ledger and database only)
   - `pnpm --filter @expense/reporting test` (not covered by `test:accounting`; required by 007)
   All must pass.
3. Confirm task 005 records the code-based verification. A device measurement is a follow-up, not
   an audit requirement.
4. Verify all plan and task links resolve.

## Archive

- Only if the audit passes, move `docs/copilot_plans/new/mobile-ux-feedback-fixes/` to
  `docs/copilot_plans/completed/mobile-ux-feedback-fixes/`.
- Update incoming relative links, then verify them again.

## Completion criteria

- [ ] Audit passed.
- [ ] Folder archived, with links verified.
