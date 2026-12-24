# 007 - Complete and archive plan

**Status:** pending

[Back to plan](../plan.md)

## Prerequisites

- [001 - Define type-switch state](001-define-type-switch-state.md)
- [002 - Add transaction-type selector](002-add-transaction-type-selector.md)
- [003 - Consolidate entry layout](003-consolidate-entry-layout.md)
- [004 - Improve review confirmation](004-improve-review-confirmation.md)
- [005 - Add focused mobile tests](005-add-focused-mobile-tests.md)
- [006 - Verify transaction-entry flow](006-verify-transaction-entry-flow.md)

## Completion and archive gate

1. Verify every preceding task is `done`.
2. Verify the plan and task status fields are consistent.
3. Confirm all required verification for this plan passed:
   - `pnpm --filter @expense/mobile test`
   - `pnpm typecheck`
   - `pnpm lint`
   - `pnpm test:accounting`
4. Confirm no accounting or ledger behavior changed and no migration is required.
5. Rebase external relative Markdown links if their resolution would change under the move.
6. Set this task to `done` and set the plan status to `completed`.
7. Move the whole plan folder from `docs/copilot_plans/new/concise-single-screen-transaction-entry/`
   to `docs/copilot_plans/completed/concise-single-screen-transaction-entry/`.
8. Update any incoming relative links in other new/completed plans that target this former location.
9. Verify all affected internal and external Markdown links resolve after the move.

Do not mark this task done, mark the plan completed, or move the folder if any prerequisite is not
done or required verification failed. In that case, keep the plan under `new/` and leave this task
pending or blocked with the blocker documented.
